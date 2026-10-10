import re
from decimal import Decimal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import Product
from app.models.user import User
from app.routers.inventory import owned_store_or_404

router = APIRouter(prefix="/barcode", tags=["barcode"])


class BarcodeOut(BaseModel):
    source: str  # "store", "openfoodfacts" or "none"
    barcode: str
    product_id: int | None = None
    name: str | None = None
    brand: str | None = None
    unit: str | None = None
    mrp: Decimal | None = None


def lookup_open_food_facts(code: str) -> dict | None:
    try:
        resp = httpx.get(
            f"https://world.openfoodfacts.org/api/v2/product/{code}.json",
            params={"fields": "product_name,brands,quantity"},
            headers={"User-Agent": "ShelfSense/1.0"},
            timeout=4.0,
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
    except (httpx.HTTPError, ValueError):
        return None

    if data.get("status") != 1:
        return None
    product = data.get("product") or {}
    name = (product.get("product_name") or "").strip()
    if not name:
        return None
    brand = (product.get("brands") or "").split(",")[0].strip()
    unit = (product.get("quantity") or "").strip()
    return {
        "name": name[:150],
        "brand": brand[:100] or None,
        "unit": unit[:20] or None,
    }


@router.get("/{code}", response_model=BarcodeOut)
def lookup(code: str, store_id: int, db: Session = Depends(get_db),
           user: User = Depends(require_role("merchant"))):
    if not re.fullmatch(r"\d{8,14}", code):
        raise HTTPException(status_code=400, detail="A barcode must be 8 to 14 digits")
    owned_store_or_404(db, store_id, user)

    product = db.scalar(select(Product).where(
        Product.store_id == store_id, Product.barcode == code))
    if product:
        return BarcodeOut(source="store", barcode=code, product_id=product.id,
                          name=product.name, brand=product.brand,
                          unit=product.unit, mrp=product.mrp)

    found = lookup_open_food_facts(code)
    if found:
        return BarcodeOut(source="openfoodfacts", barcode=code, **found)
    return BarcodeOut(source="none", barcode=code)