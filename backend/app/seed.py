from sqlalchemy import select
from app.db.session import SessionLocal
from app.models.catalog import Category

# name, watch_days, discount_days, urgent_days
DEFAULTS = [
    ("Dairy", 4, 2, 1),
    ("Bakery", 2, 1, 0),
    ("Snacks", 45, 20, 7),
    ("Staples", 90, 45, 14),
    ("Beverages", 60, 30, 7),
    ("Other", 14, 7, 2),
]


def run():
    with SessionLocal() as db:
        for name, watch, discount, urgent in DEFAULTS:
            if not db.scalar(select(Category).where(Category.name == name)):
                db.add(Category(name=name, watch_days=watch,
                                discount_days=discount, urgent_days=urgent))
        db.commit()
    print("Categories ready")


if __name__ == "__main__":
    run()