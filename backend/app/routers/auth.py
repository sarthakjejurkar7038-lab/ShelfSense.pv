from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.core.security import (create_access_token, hash_password, hash_token,
                               new_token, verify_password)
from app.db.session import get_db
from app.models.security import PasswordReset, RefreshToken
from app.models.user import User
from app.schemas.user import (ForgotIn, RefreshIn, ResetIn, Token, UserCreate,
                              UserOut)
from app.services.mailer import send_email
from app.services.ratelimit import login_limiter, reset_limiter

router = APIRouter(prefix="/auth", tags=["auth"])
TERMS_VERSION = "2026-10-12"


def issue_tokens(db: Session, user: User) -> Token:
    refresh = new_token()
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_days),
    ))
    db.commit()
    return Token(access_token=create_access_token(user.id, user.role), refresh_token=refresh)


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: UserCreate, db: Session = Depends(get_db)):
    if not data.accept_terms:
        raise HTTPException(
            status_code=400,
            detail="Please accept the Terms of Service and the Privacy Policy to create an account.",
        )
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        accepted_terms_at=datetime.now(timezone.utc),
        terms_version=TERMS_VERSION,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    key = form.username.strip().lower()
    login_limiter.check(key)
    user = db.scalar(select(User).where(User.email == key))
    if not user or not user.is_active or not verify_password(form.password, user.password_hash):
        login_limiter.fail(key)
        raise HTTPException(status_code=401, detail="Wrong email or password")
    login_limiter.reset(key)
    return issue_tokens(db, user)


@router.post("/refresh", response_model=Token)
def refresh(data: RefreshIn, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    row = db.scalar(select(RefreshToken)
                    .where(RefreshToken.token_hash == hash_token(data.refresh_token))
                    .with_for_update())
    if not row or row.revoked_at is not None or row.expires_at < now:
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
    row.revoked_at = now  # each refresh token works only once
    return issue_tokens(db, user)


@router.post("/logout")
def logout(data: RefreshIn, db: Session = Depends(get_db)):
    row = db.scalar(select(RefreshToken)
                    .where(RefreshToken.token_hash == hash_token(data.refresh_token)))
    if row and row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        db.commit()
    return {"ok": True}


@router.post("/forgot-password")
def forgot_password(data: ForgotIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    reset_limiter.check(email)
    reset_limiter.fail(email)

    user = db.scalar(select(User).where(User.email == email))
    if user and user.is_active:
        token = new_token()
        db.add(PasswordReset(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.reset_minutes),
        ))
        db.commit()
        link = f"{settings.frontend_url.rstrip('/')}/reset?token={token}"
        send_email(
            user.email,
            "Reset your ShelfSense password",
            f"Open this link to choose a new password. It works for "
            f"{settings.reset_minutes} minutes and only once:\n\n{link}\n\n"
            f"If you did not ask for this, you can ignore this email.",
        )
    # The same answer for every email, so nobody can find out who has an account.
    return {"message": "If that email has an account, we sent a reset link."}


@router.post("/reset-password")
def reset_password(data: ResetIn, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    row = db.scalar(select(PasswordReset)
                    .where(PasswordReset.token_hash == hash_token(data.token))
                    .with_for_update())
    if not row or row.used_at is not None or row.expires_at < now:
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired.")
    user = db.get(User, row.user_id)
    user.password_hash = hash_password(data.password)

    db.execute(update(PasswordReset)
               .where(PasswordReset.user_id == user.id, PasswordReset.used_at.is_(None))
               .values(used_at=now).execution_options(synchronize_session=False))
    # log out every device
    db.execute(update(RefreshToken)
               .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
               .values(revoked_at=now).execution_options(synchronize_session=False))
    db.commit()
    login_limiter.reset(user.email)
    return {"message": "Password changed. You can log in now."}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user