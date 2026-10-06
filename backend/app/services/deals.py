from decimal import Decimal, ROUND_HALF_UP

SUGGESTED = {"WATCH": 0, "DISCOUNT": 20, "URGENT": 40}


def suggested_discount_pct(status: str) -> int:
    return SUGGESTED.get(status, 0)


def price_after_discount(mrp: Decimal, pct: int) -> Decimal:
    return (mrp * (100 - pct) / 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def discount_pct(mrp: Decimal, deal_price: Decimal) -> int:
    value = (mrp - deal_price) / mrp * 100
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))