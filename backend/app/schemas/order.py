from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field


class OrderCreate(BaseModel):
    deal_id: int
    quantity: int = Field(gt=0, le=10)


class OrderOut(BaseModel):
    id: int
    store_name: str
    store_address: str
    product_name: str
    quantity: int
    unit_price: Decimal
    total: Decimal
    status: str
    pickup_code: str | None
    reviewed: bool = False
    reported: bool = False
    expires_at: datetime
    created_at: datetime


class StoreOrderOut(BaseModel):
    id: int
    product_name: str
    quantity: int
    total: Decimal
    status: str
    expires_at: datetime
    created_at: datetime
    model_config = {"from_attributes": True}


class VerifyPickup(BaseModel):
    store_id: int
    code: str = Field(pattern=r"^\d{6}$")