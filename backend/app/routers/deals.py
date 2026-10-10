from app.models.engagement import Favorite
from app.models.store import Store
from app.services.notify import notify


from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.deal import Deal
from app.models.user import User
from app.routers.inventory import owned_store_or_404
from app.schemas.deal import DealCreate, DealOut, SuggestionOut
from app.services.deals import (discount_pct, price_after_discount,
                                suggested_discount_pct)
from app.services.expiry import days_left, expiry_status

router = APIRouter(prefix="/deals", tags=["deals"])


def batch_status(batch: InventoryBatch, category: Category) -> str:
    return expiry_status(batch.expiry_date, category.watch_days,
                         category.discount_days, category.urgent_days)


def deal_out(deal: Deal, batch: InventoryBatch, product: Product) -> DealOut:
    return DealOut(
        id=deal.id,
        batch_id=batch.id,
        product_name=product.name,
        mrp=product.mrp,
        deal_price=deal.deal_price,
        discount_pct=discount_pct(product.mrp, deal.deal_price),
        quantity_limit=deal.quantity_limit,
        status=deal.status,
        expiry_date=batch.expiry_date,
        days_left=days_left(batch.expiry_date),
        below_cost=batch.cost_price is not None and deal.deal_price < batch.cost_price,
    )


def load_batch(db: Session, batch_id: int, user: User):
    batch = db.get(InventoryBatch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    owned_store_or_404(db, batch.store_id, user)
    product = db.get(Product, batch.product_id)
    category = db.get(Category, product.category_id)
    return batch, product, category


@router.get("/suggestion", response_model=SuggestionOut)
def suggestion(batch_id: int, db: Session = Depends(get_db),
               user: User = Depends(require_role("merchant"))):
    batch, product, category = load_batch(db, batch_id, user)
    status = batch_status(batch, category)
    pct = suggested_discount_pct(status)
    price = price_after_discount(product.mrp, pct)
    warning = None
    if status == "EXPIRED":
        warning = "This batch is expired and cannot be sold."
    elif batch.cost_price is not None and price < batch.cost_price:
        warning = "Suggested price is below your cost price."
    elif pct == 0:
        warning = "No discount needed yet."
    return SuggestionOut(batch_id=batch.id, status=status, suggested_discount_pct=pct,
                         mrp=product.mrp, suggested_price=price,
                         cost_price=batch.cost_price, warning=warning)


@router.post("", response_model=DealOut, status_code=201)
def create_deal(data: DealCreate, db: Session = Depends(get_db),
                user: User = Depends(require_role("merchant"))):
    batch, product, category = load_batch(db, data.batch_id, user)

    if batch_status(batch, category) == "EXPIRED":
        raise HTTPException(status_code=400, detail="Expired batch cannot be sold")
    if data.deal_price >= product.mrp:
        raise HTTPException(status_code=400, detail="Deal price must be lower than MRP")
    available = batch.quantity_total - batch.quantity_reserved
    if data.quantity_limit > available:
        raise HTTPException(status_code=400,
                            detail=f"Only {available} units available in this batch")
    existing = db.scalar(select(Deal).where(Deal.batch_id == batch.id,
                                            Deal.status == "active"))
    if existing:
        raise HTTPException(status_code=400, detail="This batch already has an active deal")

    deal = Deal(batch_id=batch.id, store_id=batch.store_id,
                deal_price=data.deal_price, quantity_limit=data.quantity_limit)
    db.add(deal)
    store = db.get(Store, batch.store_id)
    if store.status == "approved" and not store.is_paused:
        pct = discount_pct(product.mrp, data.deal_price)
        fans = db.scalars(select(Favorite.user_id).where(Favorite.store_id == store.id)).all()
        for uid in fans:
            notify(db, uid, "new_deal", f"New deal at {store.name}",
                   f"{product.name} for ₹{data.deal_price} ({pct}% off).")
    db.commit()
    db.refresh(deal)
    return deal_out(deal, batch, product)


@router.get("/mine", response_model=list[DealOut])
def my_deals(store_id: int, db: Session = Depends(get_db),
             user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    rows = db.execute(
        select(Deal, InventoryBatch, Product)
        .join(InventoryBatch, Deal.batch_id == InventoryBatch.id)
        .join(Product, InventoryBatch.product_id == Product.id)
        .where(Deal.store_id == store_id)
        .order_by(Deal.id.desc())
    ).all()
    return [deal_out(d, b, p) for d, b, p in rows]


@router.post("/{deal_id}/stop", response_model=DealOut)
def stop_deal(deal_id: int, db: Session = Depends(get_db),
              user: User = Depends(require_role("merchant"))):
    deal = db.get(Deal, deal_id)
    if not deal:
        raise HTTPException(status_code=404, detail="Deal not found")
    batch, product, category = load_batch(db, deal.batch_id, user)
    deal.status = "stopped"
    db.commit()
    db.refresh(deal)
    return deal_out(deal, batch, product)