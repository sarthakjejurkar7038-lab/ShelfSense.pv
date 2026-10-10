from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.feedback import Review
from app.models.order import Order
from app.models.store import Store
from app.models.user import User
from app.routers.inventory import owned_store_or_404
from app.schemas.feedback import ReviewCreate, ReviewOut, StoreReviews
from app.services.notify import notify

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.post("", status_code=201)
def create_review(data: ReviewCreate, db: Session = Depends(get_db),
                  user: User = Depends(require_role("customer"))):
    order = db.get(Order, data.order_id)
    if not order or order.customer_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "completed":
        raise HTTPException(status_code=400,
                            detail="You can rate an order after the pickup is completed")

    store = db.get(Store, order.store_id)
    comment = (data.comment or "").strip() or None
    db.add(Review(order_id=order.id, customer_id=user.id, store_id=order.store_id,
                  rating=data.rating, comment=comment))
    notify(db, store.owner_id, "new_review", "New rating",
           f"{data.rating} star(s) for {order.product_name}.")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="You already rated this order")
    return {"ok": True}


@router.get("/store", response_model=StoreReviews)
def store_reviews(store_id: int, db: Session = Depends(get_db),
                  user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    avg, count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id))
        .where(Review.store_id == store_id)
    ).one()
    rows = db.execute(
        select(Review, Order.product_name)
        .join(Order, Review.order_id == Order.id)
        .where(Review.store_id == store_id)
        .order_by(Review.id.desc())
        .limit(50)
    ).all()
    return StoreReviews(
        average=round(float(avg), 1) if avg is not None else None,
        count=int(count),
        reviews=[ReviewOut(id=r.id, rating=r.rating, comment=r.comment,
                           product_name=name, created_at=r.created_at)
                 for r, name in rows],
    )