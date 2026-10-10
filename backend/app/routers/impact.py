from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import InventoryBatch, Product
from app.models.order import Order
from app.models.user import User
from app.routers.inventory import owned_store_or_404

router = APIRouter(prefix="/impact", tags=["impact"])


def totals(db: Session, *conditions):
    row = db.execute(
        select(
            func.count(Order.id),
            func.coalesce(func.sum(Order.quantity), 0),
            func.coalesce(func.sum(Order.total), 0),
            func.coalesce(func.sum(Order.quantity * (Product.mrp - Order.unit_price)), 0),
        )
        .select_from(Order)
        .join(InventoryBatch, Order.batch_id == InventoryBatch.id)
        .join(Product, InventoryBatch.product_id == Product.id)
        .where(Order.status == "completed", *conditions)
    ).one()
    return {
        "orders_completed": int(row[0]),
        "units_rescued": int(row[1]),
        "revenue_rs": float(row[2]),
        "customer_savings_rs": float(row[3]),
    }


@router.get("/merchant")
def merchant_impact(store_id: int, db: Session = Depends(get_db),
                    user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    return totals(db, Order.store_id == store_id)


@router.get("/customer")
def customer_impact(db: Session = Depends(get_db),
                    user: User = Depends(require_role("customer"))):
    return totals(db, Order.customer_id == user.id)