import os
from decimal import Decimal
from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace

from dotenv import dotenv_values
from sqlalchemy.engine import make_url

# Point the app at a separate TEST database BEFORE the app is imported.
_base = os.environ.get("TEST_DATABASE_URL") or dotenv_values(
    Path(__file__).resolve().parents[1] / ".env"
).get("DATABASE_URL")
if not _base:
    raise RuntimeError("Set DATABASE_URL in backend/.env first")
_url = make_url(_base)
if not (_url.database or "").endswith("_test"):
    _url = _url.set(database=f"{_url.database}_test")
os.environ["DATABASE_URL"] = _url.render_as_string(hide_password=False)
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-0123456789abcdef")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.core.security import create_access_token, hash_password  # noqa: E402
from app.db.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (Category, Deal, InventoryBatch, Product,  # noqa: E402
                        Store, User)
from app.services import ratelimit  # noqa: E402
from app.services.expiry import today_india  # noqa: E402

assert engine.url.database.endswith("_test"), "Tests must never run on the real database"


@pytest.fixture(scope="session", autouse=True)
def _schema():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def _clean():
    names = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))
    for limiter in (ratelimit.login_limiter, ratelimit.reset_limiter,
                    ratelimit.pickup_limiter):
        limiter.hits.clear()
    yield


class Shop:
    """Creates test data directly in the test database."""

    def __init__(self):
        self.db = SessionLocal()
        self.count = 0

    def user(self, role="customer"):
        self.count += 1
        user = User(email=f"{role}{self.count}@test.com",
                    password_hash=hash_password("Test@12345"), role=role)
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    @staticmethod
    def auth(user):
        return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}

    def customer(self):
        return self.auth(self.user("customer"))

    def open(self, stock=5, expiry_in_days=3, price="18", min_days=0):
        owner = self.user("merchant")
        merchant = self.auth(owner)
        store = Store(owner_id=owner.id, name="Test Store", address="Main Road 1",
                      pincode="411001", latitude=18.52, longitude=73.85,
                      status="approved")
        category = Category(name="Dairy", watch_days=4, discount_days=2, urgent_days=1,
                            min_days_left=min_days)
        self.db.add_all([store, category])
        self.db.commit()
        product = Product(store_id=store.id, category_id=category.id, name="Milk",
                          unit="500 ml", mrp=Decimal("30"))
        self.db.add(product)
        self.db.commit()
        batch = InventoryBatch(product_id=product.id, store_id=store.id,
                               quantity_total=stock,
                               expiry_date=today_india() + timedelta(days=expiry_in_days))
        self.db.add(batch)
        self.db.commit()
        deal = Deal(batch_id=batch.id, store_id=store.id,
                    deal_price=Decimal(price), quantity_limit=stock)
        self.db.add(deal)
        self.db.commit()
        return SimpleNamespace(merchant=merchant, store_id=store.id,
                               batch_id=batch.id, deal_id=deal.id)

    @staticmethod
    def get(model, pk, field):
        """Reads one value with a fresh session, because the API changes data elsewhere."""
        with SessionLocal() as session:
            return getattr(session.get(model, pk), field)

    def close(self):
        self.db.close()


@pytest.fixture
def shop():
    helper = Shop()
    yield helper
    helper.close()


@pytest.fixture
def client():
    return TestClient(app)