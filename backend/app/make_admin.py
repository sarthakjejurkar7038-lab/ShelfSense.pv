import sys
from sqlalchemy import select
from app.db.session import SessionLocal
from app.models.user import User


def run(email: str):
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email.lower()))
        if not user:
            print("User not found. Register this email first.")
            return
        user.role = "admin"
        db.commit()
        print(f"{user.email} is now admin")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python -m app.make_admin email@example.com")
    else:
        run(sys.argv[1])