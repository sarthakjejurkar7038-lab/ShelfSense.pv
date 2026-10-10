from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.store import Store
from app.models.user import User
from app.schemas.store import StoreCreate, StoreOut, StoreUpdate

router = APIRouter(prefix="/stores", tags=["stores"])

NOT_NULL_FIELDS = ("name", "address", "pincode", "is_paused")


@router.post("", response_model=StoreOut, status_code=201)
def create_store(
    data: StoreCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("merchant")),
):
    store = Store(owner_id=user.id, **data.model_dump())
    db.add(store)
    db.commit()
    db.refresh(store)
    return store


@router.get("/mine", response_model=list[StoreOut])
def my_stores(
    db: Session = Depends(get_db),
    user: User = Depends(require_role("merchant")),
):
    return db.scalars(select(Store).where(Store.owner_id == user.id)).all()


@router.patch("/{store_id}", response_model=StoreOut)
def update_store(
    store_id: int,
    data: StoreUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("merchant")),
):
    store = db.get(Store, store_id)
    if not store or store.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Store not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is None and field in NOT_NULL_FIELDS:
            continue
        setattr(store, field, value)
    db.commit()
    db.refresh(store)
    return store