from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.feedback import Report
from app.models.order import Order
from app.models.store import Store
from app.models.user import User
from app.routers.inventory import owned_store_or_404
from app.schemas.feedback import (AdminReportOut, ReportCreate, ReportOut,
                                  ResolveReport)
from app.services.notify import notify

router = APIRouter(prefix="/reports", tags=["reports"])
admin_router = APIRouter(prefix="/admin/reports", tags=["admin"])


def report_out(report: Report, product_name: str) -> ReportOut:
    return ReportOut(id=report.id, order_id=report.order_id,
                     product_name=product_name, reason=report.reason,
                     details=report.details, status=report.status,
                     admin_note=report.admin_note, created_at=report.created_at)


def admin_view(db: Session, report: Report) -> AdminReportOut:
    order = db.get(Order, report.order_id)
    store = db.get(Store, report.store_id)
    customer = db.get(User, report.customer_id)
    return AdminReportOut(
        id=report.id, order_id=report.order_id, product_name=order.product_name,
        reason=report.reason, details=report.details, status=report.status,
        admin_note=report.admin_note, created_at=report.created_at,
        store_id=store.id, store_name=store.name, customer_email=customer.email,
    )


@router.post("", status_code=201)
def create_report(data: ReportCreate, db: Session = Depends(get_db),
                  user: User = Depends(require_role("customer"))):
    order = db.get(Order, data.order_id)
    if not order or order.customer_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "completed":
        raise HTTPException(status_code=400,
                            detail="You can report a problem after the pickup is completed")

    store = db.get(Store, order.store_id)
    db.add(Report(order_id=order.id, customer_id=user.id, store_id=order.store_id,
                  reason=data.reason, details=(data.details or "").strip() or None))
    notify(db, store.owner_id, "new_report", "A customer reported a problem",
           f"About {order.product_name}. Our team will review it.")
    for admin_id in db.scalars(select(User.id).where(User.role == "admin")).all():
        notify(db, admin_id, "new_report", "New problem report",
               f"{store.name}: {order.product_name} ({data.reason}).")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="You already reported this order")
    return {"ok": True}


@router.get("/store", response_model=list[ReportOut])
def store_reports(store_id: int, db: Session = Depends(get_db),
                  user: User = Depends(require_role("merchant"))):
    owned_store_or_404(db, store_id, user)
    rows = db.execute(
        select(Report, Order.product_name)
        .join(Order, Report.order_id == Order.id)
        .where(Report.store_id == store_id)
        .order_by(Report.id.desc())
        .limit(50)
    ).all()
    return [report_out(r, name) for r, name in rows]


@admin_router.get("", response_model=list[AdminReportOut])
def list_reports(status: str = Query("open", pattern="^(open|resolved|dismissed)$"),
                 db: Session = Depends(get_db),
                 admin: User = Depends(require_role("admin"))):
    reports = db.scalars(select(Report).where(Report.status == status)
                         .order_by(Report.id.desc()).limit(100)).all()
    return [admin_view(db, r) for r in reports]


@admin_router.post("/{report_id}/resolve", response_model=AdminReportOut)
def resolve_report(report_id: int, data: ResolveReport,
                   db: Session = Depends(get_db),
                   admin: User = Depends(require_role("admin"))):
    report = db.scalar(select(Report).where(Report.id == report_id).with_for_update())
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.status != "open":
        raise HTTPException(status_code=400, detail="This report was already handled")

    note = (data.note or "").strip() or None
    report.status = "resolved" if data.action == "resolve" else "dismissed"
    report.admin_note = note
    report.resolved_at = datetime.now(timezone.utc)

    order = db.get(Order, report.order_id)
    store = db.get(Store, report.store_id)
    outcome = "resolved" if report.status == "resolved" else "closed without action"
    extra = f" Note: {note}" if note else ""
    notify(db, report.customer_id, "report_update", "Your report was reviewed",
           f"Your report about {order.product_name} was {outcome}.{extra}")
    notify(db, store.owner_id, "report_update", "A report about your store was reviewed",
           f"The report about {order.product_name} was {outcome}.{extra}")
    db.commit()
    db.refresh(report)
    return admin_view(db, report)