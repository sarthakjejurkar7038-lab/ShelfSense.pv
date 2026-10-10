from pydantic import BaseModel, Field


class StoreCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    address: str = Field(min_length=5, max_length=300)
    pincode: str = Field(pattern=r"^\d{6}$")
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    pickup_hours: str | None = Field(default=None, max_length=100)


class StoreUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    address: str | None = Field(default=None, min_length=5, max_length=300)
    pincode: str | None = Field(default=None, pattern=r"^\d{6}$")
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    pickup_hours: str | None = Field(default=None, max_length=100)
    is_paused: bool | None = None


class StoreOut(BaseModel):
    id: int
    name: str
    address: str
    pincode: str
    latitude: float | None
    longitude: float | None
    status: str
    is_paused: bool
    pickup_hours: str | None
    model_config = {"from_attributes": True}