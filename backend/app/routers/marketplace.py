from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.deal import Deal
from app.models.engagement import Favorite
from app.models.feedback import Review
from app.models.store import Store
from app.models.user import User
from app.schemas.deal import NearbyDealOut
from app.services.deals import discount_pct
from app.services.expiry import days_left, today_india
from app.services.geo import distance_km
from app.services.orders import release_expired
from app.services.policy import block_reason

router = APIRouter(prefix="/deals", tags=["marketplace"])

SORTS = {
    "distance": lambda r: (r.distance_km, r.days_left),
    "discount": lambda r: (-r.discount_pct, r.distance_km),
    "expiry": lambda r: (r.days_left, r.distance_km),
    "price": lambda r: (float(r.deal_price), r.distance_km),
}


@router.get("/nearby", response_model=list[NearbyDealOut])
def nearby_deals(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    radius_km: float = Query(5, gt=0, le=50),
    category: str | None = None,
    q: str | None = Query(default=None, max_length=100),
    sort: str = Query("distance", pattern="^(distance|discount|expiry|price)$"),
    lane: str = Query("regular", pattern="^(regular|eat_today)$"),
    min_days: int = Query(0, ge=0, le=365),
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
            Store.is_paused.is_(False),
            Store.latitude.is_not(None),
            Store.longitude.is_not(None),
            InventoryBatch.expiry_date >= today_india(),
        )
    ).all()

    favorite_ids = set(db.scalars(
        select(Favorite.store_id).where(Favorite.user_id == user.id)).all())
    ratings = {
        store_id: (round(float(avg), 1), int(count))
        for store_id, avg, count in db.execute(
            select(Review.store_id, func.avg(Review.rating), func.count(Review.id))
            .group_by(Review.store_id)
        ).all()
    }
    needle = (q or "").strip().lower()

    results = []
    for deal, batch, product, cat, store in rows:
        left = days_left(batch.expiry_date)
        if cat.lane != lane or block_reason(cat, left):
            continue
        if lane == "regular" and left < min_days:
            continue
        available = min(deal.quantity_limit, batch.quantity_total - batch.quantity_reserved)
        if available <= 0:
            continue
        dist = distance_km(lat, lng, store.latitude, store.longitude)
        if dist > radius_km:
            continue
        if category and cat.name.lower() != category.lower():
            continue
        if needle:
            text = f"{product.name} {product.brand or ''} {store.name}".lower()
            if needle not in text:
                continue
        rating, rating_count = ratings.get(store.id, (None, 0))
        results.append(NearbyDealOut(
            deal_id=deal.id, product_name=product.name, brand=product.brand,
            category=cat.name, unit=product.unit, mrp=product.mrp,
            deal_price=deal.deal_price,
            discount_pct=discount_pct(product.mrp, deal.deal_price),
            quantity_available=available, expiry_date=batch.expiry_date,
            days_left=left, store_id=store.id,
            store_name=store.name, store_address=store.address,
            distance_km=round(dist, 2),
            pickup_hours=store.pickup_hours,
            is_favorite=store.id in favorite_ids,
            store_rating=rating,
            store_rating_count=rating_count,
            ends_at=deal.ends_at,
            date_type=product.date_type,
            lane=cat.lane,
        ))

    results.sort(key=SORTS[sort])
    return results