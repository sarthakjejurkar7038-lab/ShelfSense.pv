from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

Reason = Literal["expired_or_spoiled", "wrong_product", "wrong_quantity", "other"]


class ReviewCreate(BaseModel):
    order_id: int
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=500)


class ReviewOut(BaseModel):
    id: int
    rating: int
    comment: str | None
    product_name: str
    created_at: datetime


class StoreReviews(BaseModel):
    average: float | None
    count: int
    reviews: list[ReviewOut]


class ReportCreate(BaseModel):
    order_id: int
    reason: Reason
    details: str | None = Field(default=None, max_length=500)


class ReportOut(BaseModel):
    id: int
    order_id: int
    product_name: str
    reason: str
    details: str | None
    status: str
    admin_note: str | None
    created_at: datetime


class AdminReportOut(ReportOut):
    store_id: int
    store_name: str
    customer_email: str


class ResolveReport(BaseModel):
    action: Literal["resolve", "dismiss"]
    note: str | None = Field(default=None, max_length=300)