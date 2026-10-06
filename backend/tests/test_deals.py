from decimal import Decimal
from app.services.deals import (discount_pct, price_after_discount,
                                suggested_discount_pct)
from app.services.geo import distance_km


def test_price_after_discount():
    assert price_after_discount(Decimal("30"), 40) == Decimal("18.00")


def test_discount_pct():
    assert discount_pct(Decimal("30"), Decimal("22.50")) == 25


def test_suggested_discounts():
    assert suggested_discount_pct("URGENT") == 40
    assert suggested_discount_pct("DISCOUNT") == 20
    assert suggested_discount_pct("NORMAL") == 0


def test_same_point_is_zero_km():
    assert distance_km(18.5, 73.8, 18.5, 73.8) == 0


def test_one_degree_of_latitude():
    d = distance_km(0, 0, 1, 0)
    assert 111 < d < 111.4