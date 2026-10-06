from datetime import date, datetime
from zoneinfo import ZoneInfo


def today_india() -> date:
    return datetime.now(ZoneInfo("Asia/Kolkata")).date()


def days_left(expiry: date, today: date | None = None) -> int:
    today = today or today_india()
    return (expiry - today).days


def expiry_status(expiry: date, watch: int, discount: int, urgent: int,
                  today: date | None = None) -> str:
    left = days_left(expiry, today)
    if left < 0:
        return "EXPIRED"
    if left <= urgent:
        return "URGENT"
    if left <= discount:
        return "DISCOUNT"
    if left <= watch:
        return "WATCH"
    return "NORMAL"