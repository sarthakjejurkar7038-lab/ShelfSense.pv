from types import SimpleNamespace

from app.services.policy import block_reason


def cat(**kw):
    base = dict(name="Snacks", lane="regular", min_days_left=14, marketplace_allowed=True)
    base.update(kw)
    return SimpleNamespace(**base)


def test_enough_days_is_allowed():
    assert block_reason(cat(), 20) is None


def test_too_close_is_blocked():
    assert "at least 14 days" in block_reason(cat(), 5)


def test_blocked_category_is_never_allowed():
    assert block_reason(cat(marketplace_allowed=False), 90)


def test_eat_today_only_on_the_day():
    c = cat(lane="eat_today", min_days_left=0)
    assert block_reason(c, 0) is None
    assert block_reason(c, 2)


def test_too_close_deal_is_hidden_and_cannot_be_reserved(shop, client):
    w = shop.open(stock=5, expiry_in_days=3, min_days=7)
    me = shop.customer()
    nearby = client.get("/deals/nearby?lat=18.53&lng=73.86&radius_km=5", headers=me)
    assert nearby.json() == []
    r = client.post("/orders", json={"deal_id": w.deal_id, "quantity": 1}, headers=me)
    assert r.status_code == 404


def test_deal_can_be_listed_with_enough_days(shop, client):
    shop.open(stock=5, expiry_in_days=10, min_days=7)
    me = shop.customer()
    nearby = client.get("/deals/nearby?lat=18.53&lng=73.86&radius_km=5", headers=me)
    assert len(nearby.json()) == 1