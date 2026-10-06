from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.user import User
from app.routers.inventory import batch_out, fetch_batches, owned_store_or_404

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/merchant")
def merchant_dashboard(store_id: int, db: Session = Depends(get_db),
                       user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    counts = {"NORMAL": 0, "WATCH": 0, "DISCOUNT": 0, "URGENT": 0, "EXPIRED": 0}
    value_at_risk = Decimal("0")
    expired_loss = Decimal("0")

    for batch, product, category in fetch_batches(db, store_id):
        item = batch_out(batch, product, category)
        counts[item.status] += 1
        value = product.mrp * item.quantity_available
        if item.status in ("DISCOUNT", "URGENT"):
            value_at_risk += value
        elif item.status == "EXPIRED":
            expired_loss += value

    return {
        "store_id": store_id,
        "counts": counts,
        "value_at_risk_rs": float(value_at_risk),
        "expired_value_rs": float(expired_loss),
    }