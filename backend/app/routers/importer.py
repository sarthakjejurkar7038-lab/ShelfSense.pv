import csv
import io
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.catalog import Category, InventoryBatch, Product
from app.models.user import User
from app.routers.inventory import owned_store_or_404

router = APIRouter(prefix="/import", tags=["import"])

MAX_BYTES = 1_000_000
MAX_ROWS = 500
DATE_FORMATS = ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y")
REQUIRED = ("name", "unit", "mrp", "quantity", "expiry_date")


def parse_date(text: str) -> date:
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError("expiry_date must look like 2026-12-31 or 31/12/2026")


def parse_money(text: str, label: str) -> Decimal:
    cleaned = text.replace("₹", "").replace(",", "").strip()
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        raise ValueError(f"{label} must be a number")
    if not value.is_finite() or value <= 0 or value >= Decimal("100000000"):
        raise ValueError(f"{label} must be more than 0")
    return value.quantize(Decimal("0.01"))


def read_row(raw: dict, categories: dict) -> dict:
    row = {k: (v.strip() if isinstance(v, str) else "") for k, v in raw.items() if k}
    for col in REQUIRED:
        if not row.get(col):
            raise ValueError(f"{col} is empty")

    try:
        quantity = int(row["quantity"])
    except ValueError:
        raise ValueError("quantity must be a whole number")
    if not 1 <= quantity <= 100000:
        raise ValueError("quantity must be between 1 and 100000")

    category_name = row.get("category") or "Other"
    category = categories.get(category_name.lower())
    if not category:
        names = ", ".join(sorted(c.name for c in categories.values()))
        raise ValueError(f"category '{category_name}' not found. Use one of: {names}")

    return {
        "name": row["name"][:150],
        "brand": row.get("brand", "")[:100] or None,
        "barcode": row.get("barcode", "")[:32] or None,
        "unit": row["unit"][:20],
        "mrp": parse_money(row["mrp"], "mrp"),
        "category_id": category.id,
        "batch_no": row.get("batch_no", "")[:50] or None,
        "quantity": quantity,
        "expiry": parse_date(row["expiry_date"]),
        "cost": parse_money(row["cost_price"], "cost_price") if row.get("cost_price") else None,
    }


@router.post("/csv")
def import_csv(
    store_id: int,
    dry_run: bool = True,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("merchant")),
):
    owned_store_or_404(db, store_id, user)

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="File is too big (limit 1 MB)")
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Save the file as CSV UTF-8 and try again")

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="The file is empty")
    reader.fieldnames = [h.strip().lower() for h in reader.fieldnames]
    missing = [c for c in REQUIRED if c not in reader.fieldnames]
    if missing:
        raise HTTPException(status_code=400, detail="Missing columns: " + ", ".join(missing))

    categories = {c.name.lower(): c for c in db.scalars(select(Category)).all()}
    rows = []
    errors = []
    for number, raw_row in enumerate(reader, start=2):
        if number > MAX_ROWS + 1:
            raise HTTPException(status_code=400, detail=f"Too many rows (limit {MAX_ROWS})")
        if not any(isinstance(v, str) and v.strip() for v in raw_row.values()):
            continue
        try:
            rows.append({**read_row(raw_row, categories), "row": number})
        except ValueError as exc:
            errors.append({"row": number, "message": str(exc)})

    if not rows and not errors:
        raise HTTPException(status_code=400, detail="The file has no data rows")

    existing = db.scalars(select(Product).where(Product.store_id == store_id)).all()
    by_barcode = {p.barcode: p for p in existing if p.barcode}
    by_name = {(p.name.lower(), p.unit.lower()): p for p in existing}

    # All or nothing: nothing is saved if any row has a problem.
    commit = (not dry_run) and not errors and bool(rows)
    new_products = 0
    for r in rows:
        product = by_barcode.get(r["barcode"]) if r["barcode"] else None
        if product is None:
            product = by_name.get((r["name"].lower(), r["unit"].lower()))
        if product is None:
            new_products += 1
            product = Product(store_id=store_id, category_id=r["category_id"],
                              name=r["name"], brand=r["brand"], barcode=r["barcode"],
                              unit=r["unit"], mrp=r["mrp"])
            if commit:
                db.add(product)
                db.flush()
            if r["barcode"]:
                by_barcode[r["barcode"]] = product
            by_name[(r["name"].lower(), r["unit"].lower())] = product
        if commit:
            db.add(InventoryBatch(product_id=product.id, store_id=store_id,
                                  batch_no=r["batch_no"], quantity_total=r["quantity"],
                                  expiry_date=r["expiry"], cost_price=r["cost"]))
    if commit:
        db.commit()

    return {
        "dry_run": dry_run,
        "rows_checked": len(rows) + len(errors),
        "valid_rows": len(rows),
        "error_count": len(errors),
        "errors": errors[:50],
        "new_products": new_products,
        "new_batches": len(rows),
        "imported": commit,
    }