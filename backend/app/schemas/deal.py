from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field


class DealCreate(BaseModel):
    batch_id: int
    deal_price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    quantity_limit: int = Field(gt=0, le=100000)


class DealOut(BaseModel):
    id: int
    batch_id: int
    product_name: str
    mrp: Decimal
    deal_price: Decimal
    discount_pct: int
    quantity_limit: int
    status: str
    expiry_date: date
    days_left: int
    below_cost: bool


class SuggestionOut(BaseModel):
    batch_id: int
    status: str
    suggested_discount_pct: int
    mrp: Decimal
    suggested_price: Decimal
    cost_price: Decimal | None
    warning: str | None


class NearbyDealOut(BaseModel):
    deal_id: int
    product_name: str
    brand: str | None
    category: str
    unit: str
    mrp: Decimal
    deal_price: Decimal
    discount_pct: int
    quantity_available: int
    expiry_date: date
    days_left: int
    store_id: int
    store_name: str
    store_address: str
    distance_km: float
    pickup_hours: str | None = None
    is_favorite: bool = False
    store_rating: float | None = None
    store_rating_count: int = 0