import hashlib
import hmac
import secrets
from datetime import datetime, timezone

from sqlalchemy import select, text, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.catalog import InventoryBatch
from app.models.deal import Deal
from app.models.order import Order


def pickup_code_for(order: Order) -> str | None:
    """The 6-digit code is calculated from the secret key, so it is never stored."""
    if not order.code_salt:
        return None
    message = f"{order.id}:{order.store_id}:{order.code_salt}".encode()
    digest = hmac.new(settings.secret_key.encode(), message, hashlib.sha256).digest()
    return f"{int.from_bytes(digest[:8], 'big') % 1_000_000:06d}"


def assign_code_salt(db: Session, order: Order) -> None:
    """Picks a salt so this order's code differs from the store's other active codes."""
    db.execute(text("SELECT pg_advisory_xact_lock(:ns, :key)"),
               {"ns": 7001, "key": order.store_id})
    others = db.scalars(select(Order).where(
        Order.store_id == order.store_id,
        Order.status == "reserved",
        Order.id != order.id,
    )).all()
    taken = {pickup_code_for(o) for o in others}
    for _ in range(20):
        order.code_salt = secrets.token_hex(8)
        if pickup_code_for(order) not in taken:
            return
    raise RuntimeError("Could not create a pickup code")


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
    """Free the stock of reservations whose time is over, and close flash deals that ended."""
    now = datetime.now(timezone.utc)
    orders = db.scalars(
        select(Order)
        .where(Order.status == "reserved", Order.expires_at < now)
        .with_for_update(skip_locked=True)
    ).all()
    for order in orders:
        order.status = "expired"
        restore_stock(db, order)

    ended = db.execute(
        update(Deal)
        .where(Deal.status == "active", Deal.ends_at.is_not(None), Deal.ends_at < now)
        .values(status="ended")
        .execution_options(synchronize_session=False)
    )
    if orders or ended.rowcount:
        db.commit()