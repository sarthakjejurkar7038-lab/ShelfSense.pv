from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.deal import Deal
from app.models.ops import WriteOff
from app.models.user import User
from app.routers.inventory import batch_out, owned_store_or_404
from app.schemas.catalog import BatchOut, ProductOut
from app.schemas.manage import (BatchUpdate, ProductUpdate, WriteOffItem,
                                WriteOffList, WriteOffResult)
from app.services.expiry import expiry_status
from app.services.orders import release_expired

router = APIRouter(tags=["manage"])


def load_product(db: Session, product_id: int, user: User) -> Product:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    owned_store_or_404(db, product.store_id, user)
    return product


def has_active_deal(db: Session, batch_id: int) -> bool:
    return db.scalar(select(Deal.id).where(
        Deal.batch_id == batch_id, Deal.status == "active")) is not None


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductUpdate,
                   db: Session = Depends(get_db),
                   user: User = Depends(require_role("merchant"))):
    product = load_product(db, product_id, user)
    changes = data.model_dump(exclude_unset=True)
    for field in ("name", "unit", "mrp", "category_id"):
        if field in changes and changes[field] is None:
            del changes[field]

    if "category_id" in changes and not db.get(Category, changes["category_id"]):
        raise HTTPException(status_code=400, detail="Category not found")

    if "mrp" in changes:
        too_high = db.scalar(
            select(Deal.id)
            .join(InventoryBatch, Deal.batch_id == InventoryBatch.id)
            .where(InventoryBatch.product_id == product.id,
                   Deal.status == "active",
                   Deal.deal_price >= changes["mrp"])
        )
        if too_high:
            raise HTTPException(status_code=400,
                                detail="A live deal is priced at or above this MRP. Stop that deal first.")

    for field, value in changes.items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db),
                   user: User = Depends(require_role("merchant"))):
    product = load_product(db, product_id, user)
    if db.scalar(select(InventoryBatch.id).where(InventoryBatch.product_id == product.id)):
        raise HTTPException(status_code=400,
                            detail="This product has stock records, so it cannot be deleted.")
    db.delete(product)
    db.commit()
    return {"deleted": True}


@router.patch("/batches/{batch_id}", response_model=BatchOut)
def update_batch(batch_id: int, data: BatchUpdate,
                 db: Session = Depends(get_db),
                 user: User = Depends(require_role("merchant"))):
    release_expired(db)
    batch = db.scalar(select(InventoryBatch)
                      .where(InventoryBatch.id == batch_id).with_for_update())
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    owned_store_or_404(db, batch.store_id, user)

    if batch.quantity_reserved > 0:
        raise HTTPException(status_code=400,
                            detail="Customers have reserved units of this batch. Edit it after the pickups finish.")
    if has_active_deal(db, batch.id):
        raise HTTPException(status_code=400,
                            detail="This batch has a live deal. Stop the deal first.")

    changes = data.model_dump(exclude_unset=True)
    if changes.get("quantity") is not None:
        batch.quantity_total = changes["quantity"]
    if changes.get("expiry_date") is not None:
        batch.expiry_date = changes["expiry_date"]
    if "batch_no" in changes:
        batch.batch_no = (changes["batch_no"] or "").strip() or None
    if "cost_price" in changes:
        batch.cost_price = changes["cost_price"]
    db.commit()
    db.refresh(batch)

    product = db.get(Product, batch.product_id)
    category = db.get(Category, product.category_id)
    return batch_out(batch, product, category)


@router.post("/batches/{batch_id}/write-off", response_model=WriteOffResult)
def write_off(batch_id: int, db: Session = Depends(get_db),
              user: User = Depends(require_role("merchant"))):
    release_expired(db)
    batch = db.scalar(select(InventoryBatch)
                      .where(InventoryBatch.id == batch_id).with_for_update())
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    owned_store_or_404(db, batch.store_id, user)

    product = db.get(Product, batch.product_id)
    category = db.get(Category, product.category_id)
    status = expiry_status(batch.expiry_date, category.watch_days,
                           category.discount_days, category.urgent_days)
    if status != "EXPIRED":
        raise HTTPException(status_code=400, detail="Only expired batches can be written off")

    available = batch.quantity_total - batch.quantity_reserved
    if available <= 0:
        raise HTTPException(status_code=400, detail="Nothing left to write off")

    unit_value = batch.cost_price if batch.cost_price is not None else product.mrp
    value = (unit_value * available).quantize(Decimal("0.01"))

    batch.quantity_total -= available
    db.execute(
        update(Deal)
        .where(Deal.batch_id == batch.id, Deal.status == "active")
        .values(status="stopped")
        .execution_options(synchronize_session=False)
    )
    db.add(WriteOff(store_id=batch.store_id, batch_id=batch.id,
                    product_name=product.name, quantity=available, value_rs=value))
    db.commit()
    return WriteOffResult(batch_id=batch.id, quantity=available, value_rs=value)


@router.get("/write-offs", response_model=WriteOffList)
def list_write_offs(store_id: int, db: Session = Depends(get_db),
                    user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    total = db.scalar(select(func.coalesce(func.sum(WriteOff.value_rs), 0))
                      .where(WriteOff.store_id == store_id))
    rows = db.scalars(select(WriteOff).where(WriteOff.store_id == store_id)
                      .order_by(WriteOff.id.desc()).limit(20)).all()
    return WriteOffList(
        total_rs=total,
        items=[WriteOffItem(id=r.id, product_name=r.product_name, quantity=r.quantity,
                            value_rs=r.value_rs, created_at=r.created_at) for r in rows],
    )