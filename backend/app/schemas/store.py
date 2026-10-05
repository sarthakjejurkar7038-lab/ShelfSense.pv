from pydantic import BaseModel, Field


class StoreCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    address: str = Field(min_length=5, max_length=300)
    pincode: str = Field(pattern=r"^\d{6}$")
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class StoreOut(BaseModel):
    id: int
    name: str
    address: str
    pincode: str
    latitude: float | None
    longitude: float | None
    status: str
    model_config = {"from_attributes": True}