from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, ForeignKey, DateTime, Integer, Numeric, func
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class Deal(Base):
    __tablename__ = "deals"

    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("inventory_batches.id"), index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("stores.id"), index=True)
    deal_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    quantity_limit: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="active")
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )