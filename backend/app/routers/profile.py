from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.profile import CustomerProfile
from app.models.user import User
from app.schemas.profile import ProfileIn, ProfileOut

router = APIRouter(prefix="/profile", tags=["profile"])


def find_profile(db: Session, user: User):
    return db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == user.id))


def to_out(user: User, profile: CustomerProfile | None) -> ProfileOut:
    if not profile:
        return ProfileOut(email=user.email)
    return ProfileOut(
        email=user.email, name=profile.name, phone=profile.phone,
        pincode=profile.pincode, city=profile.city,
        latitude=profile.latitude, longitude=profile.longitude,
    )


@router.get("", response_model=ProfileOut)
def read_profile(db: Session = Depends(get_db),
                 user: User = Depends(require_role("customer"))):
    return to_out(user, find_profile(db, user))


@router.put("", response_model=ProfileOut)
def save_profile(data: ProfileIn, db: Session = Depends(get_db),
                 user: User = Depends(require_role("customer"))):
    profile = find_profile(db, user)
    if not profile:
        profile = CustomerProfile(user_id=user.id)
        db.add(profile)
    for field, value in data.model_dump().items():
        if isinstance(value, str):
            value = value.strip() or None
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return to_out(user, profile)