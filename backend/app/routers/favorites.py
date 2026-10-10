from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.engagement import Favorite
from app.models.store import Store
from app.models.user import User
from app.schemas.store import StoreOut

router = APIRouter(prefix="/favorites", tags=["favorites"])


def find_favorite(db: Session, user_id: int, store_id: int):
    return db.scalar(select(Favorite).where(
        Favorite.user_id == user_id, Favorite.store_id == store_id))


@router.get("", response_model=list[StoreOut])
def list_favorites(db: Session = Depends(get_db),
                   user: User = Depends(require_role("customer"))):
    return db.scalars(
        select(Store)
        .join(Favorite, Favorite.store_id == Store.id)
        .where(Favorite.user_id == user.id)
        .order_by(Store.name)
    ).all()


@router.post("/{store_id}", status_code=201)
def add_favorite(store_id: int, db: Session = Depends(get_db),
                 user: User = Depends(require_role("customer"))):
    store = db.get(Store, store_id)
    if not store or store.status != "approved":
        raise HTTPException(status_code=404, detail="Store not found")
    if not find_favorite(db, user.id, store_id):
        db.add(Favorite(user_id=user.id, store_id=store_id))
        db.commit()
    return {"favorite": True}


@router.delete("/{store_id}")
def remove_favorite(store_id: int, db: Session = Depends(get_db),
                    user: User = Depends(require_role("customer"))):
    fav = find_favorite(db, user.id, store_id)
    if fav:
        db.delete(fav)
        db.commit()
    return {"favorite": False}