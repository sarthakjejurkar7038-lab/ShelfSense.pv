from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.store import Store
from app.models.user import User
from app.schemas.store import StoreCreate, StoreOut

router = APIRouter(prefix="/stores", tags=["stores"])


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