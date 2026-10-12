from sqlalchemy import select
from app.db.session import SessionLocal
from app.models.catalog import Category

# name, watch, discount, urgent, lane, min days left to list, allowed in marketplace
DEFAULTS = [
    ("Dairy", 4, 2, 1, "regular", 3, True),
    ("Bakery", 2, 1, 0, "eat_today", 0, True),
    ("Snacks", 45, 20, 7, "regular", 14, True),
    ("Staples", 90, 45, 14, "regular", 30, True),
    ("Beverages", 60, 30, 7, "regular", 14, True),
    ("Other", 14, 7, 2, "regular", 7, True),
    ("Infant food", 60, 30, 14, "regular", 0, False),
    ("Medicines and supplements", 90, 45, 14, "regular", 0, False),
    ("Raw meat and fish", 2, 1, 0, "regular", 0, False),
]


def run():
    with SessionLocal() as db:
        for name, watch, discount, urgent, lane, min_days, allowed in DEFAULTS:
            category = db.scalar(select(Category).where(Category.name == name))
            if not category:
                category = Category(name=name)
                db.add(category)
            category.watch_days = watch
            category.discount_days = discount
            category.urgent_days = urgent
            category.lane = lane
            category.min_days_left = min_days
            category.marketplace_allowed = allowed
        db.commit()
    print("Categories ready")


if __name__ == "__main__":
    run()