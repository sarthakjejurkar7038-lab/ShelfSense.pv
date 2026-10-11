from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, Field


class ProductUpdate(BaseModel):
    category_id: int | None = None
    name: str | None = Field(default=None, min_length=2, max_length=150)
    brand: str | None = Field(default=None, max_length=100)
    barcode: str | None = Field(default=None, max_length=32)
    unit: str | None = Field(default=None, min_length=1, max_length=20)
    mrp: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)


class BatchUpdate(BaseModel):
    batch_no: str | None = Field(default=None, max_length=50)
    quantity: int | None = Field(default=None, gt=0, le=100000)
    expiry_date: date | None = None
    cost_price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)


class WriteOffResult(BaseModel):
    batch_id: int
    quantity: int
    value_rs: Decimal


class WriteOffItem(BaseModel):
    id: int
    product_name: str
    quantity: int
    value_rs: Decimal
    created_at: datetime


class WriteOffList(BaseModel):
    total_rs: Decimal
    items: list[WriteOffItem]