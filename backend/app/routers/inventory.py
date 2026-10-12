from app.services.policy import block_reason
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.store import Store
from app.models.user import User
from app.schemas.catalog import (BatchCreate, BatchOut, CategoryOut,
                                 ProductCreate, ProductOut)
from app.services.expiry import days_left, expiry_status

router = APIRouter(tags=["inventory"])


def owned_store_or_404(db: Session, store_id: int, user: User) -> Store:
    store = db.get(Store, store_id)
    if not store or store.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Store not found")
    return store


def fetch_batches(db: Session, store_id: int):
    return db.execute(
        select(InventoryBatch, Product, Category)
        .join(Product, InventoryBatch.product_id == Product.id)
        .join(Category, Product.category_id == Category.id)
        .where(InventoryBatch.store_id == store_id)
        .order_by(InventoryBatch.expiry_date)
    ).all()


def batch_out(batch: InventoryBatch, product: Product, category: Category) -> BatchOut:
    left = days_left(batch.expiry_date)
    status = expiry_status(batch.expiry_date, category.watch_days,
                           category.discount_days, category.urgent_days)
    reason = block_reason(category, left)
    return BatchOut(
        id=batch.id,
        product_id=product.id,
        product_name=product.name,
        category=category.name,
        batch_no=batch.batch_no,
        quantity_available=batch.quantity_total - batch.quantity_reserved,
        expiry_date=batch.expiry_date,
        days_left=left,
        status=status,
        listable=status != "EXPIRED" and reason is None,
        list_note=reason,
    )


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.scalars(select(Category).order_by(Category.name)).all()


@router.post("/products", response_model=ProductOut, status_code=201)
def create_product(data: ProductCreate, db: Session = Depends(get_db),
                   user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, data.store_id, user)
    if not db.get(Category, data.category_id):
        raise HTTPException(status_code=400, detail="Category not found")
    product = Product(**data.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.get("/products", response_model=list[ProductOut])
def list_products(store_id: int, db: Session = Depends(get_db),
                  user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    return db.scalars(select(Product).where(Product.store_id == store_id)
                      .order_by(Product.name)).all()


@router.post("/batches", response_model=BatchOut, status_code=201)
def create_batch(data: BatchCreate, db: Session = Depends(get_db),
                 user: User = Depends(require_role("merchant"))):
    product = db.get(Product, data.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    owned_store_or_404(db, product.store_id, user)
    batch = InventoryBatch(
        product_id=product.id,
        store_id=product.store_id,
        batch_no=data.batch_no,
        quantity_total=data.quantity,
        expiry_date=data.expiry_date,
        cost_price=data.cost_price,
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return batch_out(batch, product, db.get(Category, product.category_id))


@router.get("/batches", response_model=list[BatchOut])
def list_batches(store_id: int, status: str | None = None,
                 db: Session = Depends(get_db),
                 user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    result = [batch_out(*row) for row in fetch_batches(db, store_id)]
    if status:
        result = [b for b in result if b.status == status.upper()]
    return result