from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.main import app
from app.models import Deal, InventoryBatch, Order


def reserve(headers, deal_id, qty=1):
    return TestClient(app).post("/orders", json={"deal_id": deal_id, "quantity": qty},
                                headers=headers)


def test_last_units_are_never_oversold(shop):
    w = shop.open(stock=5)
    headers = [shop.customer() for _ in range(20)]
    with ThreadPoolExecutor(max_workers=20) as pool:
        results = list(pool.map(lambda h: reserve(h, w.deal_id), headers))
    codes = [r.status_code for r in results]
    assert codes.count(201) == 5
    assert codes.count(400) == 15
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 5
    assert shop.get(Deal, w.deal_id, "quantity_limit") == 0


def test_customer_can_hold_only_three_reservations(shop, client):
    w = shop.open(stock=10)
    me = shop.customer()
    for _ in range(3):
        assert reserve(me, w.deal_id).status_code == 201
    assert reserve(me, w.deal_id).status_code == 400


def test_pickup_code_works_once_and_is_not_stored(shop, client):
    w = shop.open(stock=5)
    me = shop.customer()
    order = reserve(me, w.deal_id, qty=2).json()
    code = order["pickup_code"]
    assert code and len(code) == 6
    assert shop.get(Order, order["id"], "pickup_code") is None

    mine = client.get("/orders/mine", headers=me).json()
    assert mine[0]["pickup_code"] == code

    wrong = "000000" if code != "000000" else "111111"
    bad = client.post("/orders/verify-pickup",
                      json={"store_id": w.store_id, "code": wrong}, headers=w.merchant)
    assert bad.status_code == 404

    ok = client.post("/orders/verify-pickup",
                     json={"store_id": w.store_id, "code": code}, headers=w.merchant)
    assert ok.status_code == 200
    assert ok.json()["status"] == "completed"

    again = client.post("/orders/verify-pickup",
                        json={"store_id": w.store_id, "code": code}, headers=w.merchant)
    assert again.status_code == 404
    assert shop.get(InventoryBatch, w.batch_id, "quantity_total") == 3
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 0


def test_cancelling_gives_the_stock_back(shop, client):
    w = shop.open(stock=5)
    me = shop.customer()
    order = reserve(me, w.deal_id, qty=3).json()
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 3

    r = client.post(f"/orders/{order['id']}/cancel", headers=me)
    assert r.status_code == 200
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 0
    assert shop.get(Deal, w.deal_id, "quantity_limit") == 5


def test_expired_batch_cannot_be_reserved(shop):
    w = shop.open(stock=5, expiry_in_days=-1)
    assert reserve(shop.customer(), w.deal_id).status_code == 404
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 0
    assert shop.get(Deal, w.deal_id, "quantity_limit") == 5


def test_reservation_time_out_frees_the_stock(shop, client):
    w = shop.open(stock=5)
    me = shop.customer()
    order = reserve(me, w.deal_id, qty=2).json()

    with SessionLocal() as db:
        db.get(Order, order["id"]).expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    mine = client.get("/orders/mine", headers=me).json()
    assert mine[0]["status"] == "expired"
    assert shop.get(InventoryBatch, w.batch_id, "quantity_reserved") == 0
    assert shop.get(Deal, w.deal_id, "quantity_limit") == 5


def test_flash_deal_stops_when_time_is_over(shop, client):
    w = shop.open(stock=5)
    with SessionLocal() as db:
        db.get(Deal, w.deal_id).ends_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    me = shop.customer()
    nearby = client.get("/deals/nearby?lat=18.53&lng=73.86&radius_km=5", headers=me)
    assert nearby.json() == []
    assert reserve(me, w.deal_id).status_code == 404
    assert shop.get(Deal, w.deal_id, "status") == "ended"