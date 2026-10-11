from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, ForeignKey, DateTime, Integer, Numeric, func
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id"))
    batch_id: Mapped[int] = mapped_column(ForeignKey("inventory_batches.id"))
    product_name: Mapped[str] = mapped_column(String(150))
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    total: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    status: Mapped[str] = mapped_column(String(20), default="reserved", index=True)
    pickup_code: Mapped[str | None] = mapped_column(String(6), nullable=True)
    code_salt: Mapped[str | None] = mapped_column(String(16), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )