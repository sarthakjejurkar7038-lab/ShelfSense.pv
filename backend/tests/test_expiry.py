from datetime import date, timedelta
from app.services.expiry import expiry_status

TODAY = date(2026, 10, 5)


def status(days):
    # dairy rules: watch 4, discount 2, urgent 1
    return expiry_status(TODAY + timedelta(days=days), 4, 2, 1, TODAY)


def test_expired():
    assert status(-1) == "EXPIRED"

def test_expires_today_is_urgent():
    assert status(0) == "URGENT"

def test_one_day_is_urgent():
    assert status(1) == "URGENT"

def test_two_days_is_discount():
    assert status(2) == "DISCOUNT"

def test_three_days_is_watch():
    assert status(3) == "WATCH"

def test_four_days_is_watch():
    assert status(4) == "WATCH"

def test_five_days_is_normal():
    assert status(5) == "NORMAL"