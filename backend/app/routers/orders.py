import hmac
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from app.services.policy import block_reason
from app.core.config import settings
from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.deal import Deal
from app.models.feedback import Report, Review
from app.models.order import Order
from app.models.store import Store
from app.models.user import User
from app.routers.inventory import owned_store_or_404
from app.schemas.order import OrderCreate, OrderOut, StoreOrderOut, VerifyPickup
from app.services.expiry import days_left, today_india
from app.services.notify import notify
from app.services.orders import (assign_code_salt, pickup_code_for,
                                 release_expired, restore_stock)
from app.services.ratelimit import pickup_limiter

router = APIRouter(prefix="/orders", tags=["orders"])

MAX_ACTIVE_ORDERS = 3


def customer_view(db: Session, order: Order) -> OrderOut:
    store = db.get(Store, order.store_id)
    reviewed = db.scalar(select(Review.id).where(Review.order_id == order.id)) is not None
    reported = db.scalar(select(Report.id).where(Report.order_id == order.id)) is not None
    return OrderOut(
        id=order.id,
        store_name=store.name,
        store_address=store.address,
        product_name=order.product_name,
        quantity=order.quantity,
        unit_price=order.unit_price,
        total=order.total,
        status=order.status,
        pickup_code=pickup_code_for(order) if order.status == "reserved" else None,
        reviewed=reviewed,
        reported=reported,
        expires_at=order.expires_at,
        created_at=order.created_at,
    )


@router.post("", response_model=OrderOut, status_code=201)
def create_order(data: OrderCreate, db: Session = Depends(get_db),
                 user: User = Depends(require_role("customer"))):
    release_expired(db)

    active = db.scalar(select(func.count(Order.id)).where(
        Order.customer_id == user.id, Order.status == "reserved"))
    if active >= MAX_ACTIVE_ORDERS:
        raise HTTPException(status_code=400,
                            detail="You already have 3 active reservations")

    deal = db.get(Deal, data.deal_id)
    if not deal or deal.status != "active":
        raise HTTPException(status_code=404, detail="Deal not available")
    store = db.get(Store, deal.store_id)
    if not store or store.status != "approved" or store.is_paused:
        raise HTTPException(status_code=404, detail="Deal not available")
    batch = db.get(InventoryBatch, deal.batch_id)
    product = db.get(Product, batch.product_id)
    category = db.get(Category, product.category_id)
    if block_reason(category, days_left(batch.expiry_date)):
        raise HTTPException(status_code=404, detail="Deal not available")
    qty = data.quantity

    # 1. take units from the deal (only if enough are left)
    result = db.execute(
        update(Deal)
        .where(Deal.id == deal.id, Deal.status == "active",
               Deal.quantity_limit >= qty)
        .values(quantity_limit=Deal.quantity_limit - qty)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        db.rollback()
        raise HTTPException(status_code=400, detail="Not enough units left in this deal")

    # 2. lock the stock (only if enough is free and the batch is not expired)
    result = db.execute(
        update(InventoryBatch)
        .where(
            InventoryBatch.id == batch.id,
            InventoryBatch.expiry_date >= today_india(),
            InventoryBatch.quantity_total - InventoryBatch.quantity_reserved >= qty,
        )
        .values(quantity_reserved=InventoryBatch.quantity_reserved + qty)
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        db.rollback()
        raise HTTPException(status_code=400, detail="Not enough stock, or batch expired")

    order = Order(
        customer_id=user.id,
        store_id=store.id,
        deal_id=deal.id,
        batch_id=batch.id,
        product_name=product.name,
        quantity=qty,
        unit_price=deal.deal_price,
        total=deal.deal_price * qty,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.reservation_minutes),
    )
    db.add(order)
    db.flush()
    assign_code_salt(db, order)
    notify(db, store.owner_id, "new_order", "New reservation",
           f"{qty} x {product.name} reserved by a customer. Ask for the pickup code.")
    db.commit()
    db.refresh(order)
    return customer_view(db, order)


@router.get("/mine", response_model=list[OrderOut])
def my_orders(db: Session = Depends(get_db),
              user: User = Depends(require_role("customer"))):
    release_expired(db)
    orders = db.scalars(select(Order).where(Order.customer_id == user.id)
                        .order_by(Order.id.desc())).all()
    return [customer_view(db, o) for o in orders]


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(order_id: int, db: Session = Depends(get_db),
                 user: User = Depends(require_role("customer"))):
    order = db.scalar(select(Order).where(
        Order.id == order_id, Order.customer_id == user.id).with_for_update())
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "reserved":
        raise HTTPException(status_code=400, detail="Only reserved orders can be cancelled")
    order.status = "cancelled"
    restore_stock(db, order)
    store = db.get(Store, order.store_id)
    notify(db, store.owner_id, "order_cancelled", "Reservation cancelled",
           f"A customer cancelled {order.quantity} x {order.product_name}. Stock is back.")
    db.commit()
    db.refresh(order)
    return customer_view(db, order)


@router.get("/store", response_model=list[StoreOrderOut])
def store_orders(store_id: int, status: str | None = None,
                 db: Session = Depends(get_db),
                 user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    release_expired(db)
    query = select(Order).where(Order.store_id == store_id)
    if status:
        query = query.where(Order.status == status.lower())
    return db.scalars(query.order_by(Order.id.desc())).all()


@router.post("/verify-pickup", response_model=StoreOrderOut)
def verify_pickup(data: VerifyPickup, db: Session = Depends(get_db),
                  user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, data.store_id, user)
    key = str(user.id)
    pickup_limiter.check(key)
    release_expired(db)

    candidates = db.scalars(select(Order).where(
        Order.store_id == data.store_id, Order.status == "reserved",
    ).with_for_update()).all()
    order = None
    for candidate in candidates:
        code = pickup_code_for(candidate)
        if code and hmac.compare_digest(code, data.code):
            order = candidate
            break
    if not order:
        pickup_limiter.fail(key)
        raise HTTPException(status_code=404, detail="Invalid or expired code")

    batch = db.get(InventoryBatch, order.batch_id)
    if batch.expiry_date < today_india():
        raise HTTPException(status_code=400,
                            detail="This batch has expired and cannot be handed over")

    # the units leave the shop: reduce total stock and the reserved count
    db.execute(
        update(InventoryBatch)
        .where(InventoryBatch.id == order.batch_id)
        .values(
            quantity_total=InventoryBatch.quantity_total - order.quantity,
            quantity_reserved=InventoryBatch.quantity_reserved - order.quantity,
        )
        .execution_options(synchronize_session=False)
    )
    order.status = "completed"
    order.completed_at = datetime.now(timezone.utc)
    notify(db, order.customer_id, "order_completed", "Pickup completed",
           f"You collected {order.quantity} x {order.product_name}. Enjoy!")
    db.commit()
    db.refresh(order)
    pickup_limiter.reset(key)
    return order