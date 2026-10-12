from datetime import date
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

DateType = Literal["best_before", "use_by"]


class CategoryOut(BaseModel):
    id: int
    name: str
    watch_days: int
    discount_days: int
    urgent_days: int
    lane: str
    min_days_left: int
    marketplace_allowed: bool
    model_config = {"from_attributes": True}


class ProductCreate(BaseModel):
    store_id: int
    category_id: int
    name: str = Field(min_length=2, max_length=150)
    brand: str | None = Field(default=None, max_length=100)
    barcode: str | None = Field(default=None, max_length=32)
    unit: str = Field(min_length=1, max_length=20)
    mrp: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    date_type: DateType = "best_before"


class ProductOut(BaseModel):
    id: int
    store_id: int
    category_id: int
    name: str
    brand: str | None
    barcode: str | None
    unit: str
    mrp: Decimal
    date_type: str
    model_config = {"from_attributes": True}


class BatchCreate(BaseModel):
    product_id: int
    batch_no: str | None = Field(default=None, max_length=50)
    quantity: int = Field(gt=0, le=100000)
    expiry_date: date
    cost_price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)


class BatchOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    category: str
    batch_no: str | None
    quantity_available: int
    expiry_date: date
    days_left: int
    status: str
    listable: bool = False
    list_note: str | None = None