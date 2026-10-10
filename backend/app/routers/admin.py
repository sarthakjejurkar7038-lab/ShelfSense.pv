from app.services.notify import notify
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.store import Store
from app.models.user import User
from app.schemas.store import StoreOut

router = APIRouter(prefix="/admin", tags=["admin"])


def set_status(db: Session, store_id: int, status: str) -> Store:
    store = db.get(Store, store_id)
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    store.status = status
    notify(db, store.owner_id, "store_status", f"Store {status}",
           f"Your store {store.name} is now {status}.")
    db.commit()
    db.refresh(store)
    return store


@router.get("/stores", response_model=list[StoreOut])
def list_stores(status: str = "pending", db: Session = Depends(get_db),
                admin: User = Depends(require_role("admin"))):
    return db.scalars(select(Store).where(Store.status == status)
                      .order_by(Store.id)).all()


@router.post("/stores/{store_id}/approve", response_model=StoreOut)
def approve_store(store_id: int, db: Session = Depends(get_db),
                  admin: User = Depends(require_role("admin"))):
    return set_status(db, store_id, "approved")


@router.post("/stores/{store_id}/suspend", response_model=StoreOut)
def suspend_store(store_id: int, db: Session = Depends(get_db),
                  admin: User = Depends(require_role("admin"))):
    return set_status(db, store_id, "suspended")