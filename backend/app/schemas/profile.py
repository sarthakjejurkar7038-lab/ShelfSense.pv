from pydantic import BaseModel, Field


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, pattern=r"^[6-9]\d{9}$")
    pincode: str | None = Field(default=None, pattern=r"^\d{6}$")
    city: str | None = Field(default=None, max_length=80)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class ProfileOut(BaseModel):
    email: str
    name: str | None = None
    phone: str | None = None
    pincode: str | None = None
    city: str | None = None
    latitude: float | None = None
    longitude: float | None = None