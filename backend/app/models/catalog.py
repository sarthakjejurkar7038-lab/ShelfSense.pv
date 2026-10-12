from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import (Boolean, Date, DateTime, ForeignKey, Integer, Numeric,
                        String, func, true)
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    watch_days: Mapped[int] = mapped_column(Integer)
    discount_days: Mapped[int] = mapped_column(Integer)
    urgent_days: Mapped[int] = mapped_column(Integer)
    lane: Mapped[str] = mapped_column(String(20), default="regular", server_default="regular")
    min_days_left: Mapped[int] = mapped_column(Integer, default=7, server_default="7")
    marketplace_allowed: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=true()
    )


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    name: Mapped[str] = mapped_column(String(150))
    brand: Mapped[str | None] = mapped_column(String(100), nullable=True)
    barcode: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    unit: Mapped[str] = mapped_column(String(20))
    mrp: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    date_type: Mapped[str] = mapped_column(
        String(12), default="best_before", server_default="best_before"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class InventoryBatch(Base):
    __tablename__ = "inventory_batches"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    batch_no: Mapped[str | None] = mapped_column(String(50), nullable=True)
    quantity_total: Mapped[int] = mapped_column(Integer)
    quantity_reserved: Mapped[int] = mapped_column(Integer, default=0)
    expiry_date: Mapped[date] = mapped_column(Date, index=True)
    cost_price: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )