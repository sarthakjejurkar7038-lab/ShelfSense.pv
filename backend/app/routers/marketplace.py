from app.services.orders import release_expired
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.deal import Deal
from app.models.store import Store
from app.models.user import User
from app.schemas.deal import NearbyDealOut
from app.services.deals import discount_pct
from app.services.expiry import days_left, today_india
from app.services.geo import distance_km

router = APIRouter(prefix="/deals", tags=["marketplace"])


@router.get("/nearby", response_model=list[NearbyDealOut])
def nearby_deals(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    radius_km: float = Query(5, gt=0, le=50),
    category: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    
):
    release_expired(db)
    
    rows = db.execute(
        
        select(Deal, InventoryBatch, Product, Category, Store)
        .join(InventoryBatch, Deal.batch_id == InventoryBatch.id)
        .join(Product, InventoryBatch.product_id == Product.id)
        .join(Category, Product.category_id == Category.id)
        .join(Store, Deal.store_id == Store.id)
        .where(
            Deal.status == "active",
            Store.status == "approved",
            Store.latitude.is_not(None),
            Store.longitude.is_not(None),
            InventoryBatch.expiry_date >= today_india(),
        )
    ).all()

    results = []
    for deal, batch, product, cat, store in rows:
        available = min(deal.quantity_limit, batch.quantity_total - batch.quantity_reserved)
        if available <= 0:
            continue
        dist = distance_km(lat, lng, store.latitude, store.longitude)
        if dist > radius_km:
            continue
        if category and cat.name.lower() != category.lower():
            continue
        results.append(NearbyDealOut(
            deal_id=deal.id, product_name=product.name, brand=product.brand,
            category=cat.name, unit=product.unit, mrp=product.mrp,
            deal_price=deal.deal_price,
            discount_pct=discount_pct(product.mrp, deal.deal_price),
            quantity_available=available, expiry_date=batch.expiry_date,
            days_left=days_left(batch.expiry_date), store_id=store.id,
            store_name=store.name, store_address=store.address,
            distance_km=round(dist, 2),
        ))
    results.sort(key=lambda r: (r.distance_km, r.days_left))
    return results