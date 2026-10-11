from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.engagement import Notification
from app.models.store import Store
from app.models.user import User
from app.routers.inventory import batch_out, fetch_batches, owned_store_or_404
from app.services.notify import notify

router = APIRouter(prefix="/alerts", tags=["alerts"])


def scan_store(db: Session, store: Store) -> dict:
    """Creates an expiry alert for the store owner. The caller commits."""
    urgent = 0
    discount = 0
    value = Decimal("0")
    for batch, product, category in fetch_batches(db, store.id):
        item = batch_out(batch, product, category)
        if item.status == "URGENT":
            urgent += 1
        elif item.status == "DISCOUNT":
            discount += 1
        else:
            continue
        value += product.mrp * item.quantity_available

    if urgent + discount == 0:
        return {"created": False, "message": "Nothing needs action right now."}

    since = datetime.now(timezone.utc) - timedelta(hours=12)
    recent = db.scalar(select(Notification.id).where(
        Notification.user_id == store.owner_id,
        Notification.type == "expiry_alert",
        Notification.created_at >= since,
    ))
    if recent:
        return {"created": False,
                "message": "You already got an expiry alert in the last 12 hours."}

    notify(db, store.owner_id, "expiry_alert",
           f"{urgent + discount} items need action at {store.name}",
           f"{urgent} urgent and {discount} in the discount stage. "
           f"Value at risk: ₹{value:.2f}. Create deals before they expire.")
    return {"created": True, "message": "Alert created. Check the bell."}


@router.post("/expiry-scan")
def expiry_scan(store_id: int, db: Session = Depends(get_db),
                user: User = Depends(require_role("merchant"))):
    store = owned_store_or_404(db, store_id, user)
    result = scan_store(db, store)
    db.commit()
    return result