import secrets
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.catalog import InventoryBatch
from app.models.deal import Deal
from app.models.order import Order


def generate_code(db: Session, store_id: int) -> str:
    """6-digit code that is unique among this store's active orders."""
    for _ in range(20):
        code = f"{secrets.randbelow(1_000_000):06d}"
        taken = db.scalar(
            select(Order.id).where(
                Order.store_id == store_id,
                Order.pickup_code == code,
                Order.status == "reserved",
            )
        )
        if not taken:
            return code
    raise RuntimeError("Could not generate a pickup code")


def restore_stock(db: Session, order: Order) -> None:
    """Give the reserved units back to the batch and the deal."""
    db.execute(
        update(InventoryBatch)
        .where(InventoryBatch.id == order.batch_id)
        .values(quantity_reserved=InventoryBatch.quantity_reserved - order.quantity)
        .execution_options(synchronize_session=False)
    )
    db.execute(
        update(Deal)
        .where(Deal.id == order.deal_id)
        .values(quantity_limit=Deal.quantity_limit + order.quantity)
        .execution_options(synchronize_session=False)
    )


def release_expired(db: Session) -> None:
    """Free the stock of reservations whose time is over."""
    now = datetime.now(timezone.utc)
    orders = db.scalars(
        select(Order)
        .where(Order.status == "reserved", Order.expires_at < now)
        .with_for_update(skip_locked=True)
    ).all()
    for order in orders:
        order.status = "expired"
        restore_stock(db, order)
    if orders:
        db.commit()