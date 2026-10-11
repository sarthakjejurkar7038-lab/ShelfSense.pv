import hmac

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.store import Store
from app.routers.alerts import scan_store
from app.services.orders import release_expired

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("/expiry-alerts")
def run_expiry_alerts(x_job_key: str = Header(default=""), db: Session = Depends(get_db)):
    """Called by a daily scheduler. It needs the secret JOB_KEY in the X-Job-Key header."""
    if not settings.job_key or not hmac.compare_digest(
            x_job_key.encode(), settings.job_key.encode()):
        raise HTTPException(status_code=403, detail="Not allowed")

    release_expired(db)
    stores = db.scalars(select(Store).where(Store.status == "approved")).all()
    created = 0
    for store in stores:
        if scan_store(db, store)["created"]:
            created += 1
        db.commit()
    return {"stores_checked": len(stores), "alerts_created": created}