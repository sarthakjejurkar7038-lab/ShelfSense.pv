from app.core.config import settings
from app.core.config import settings
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import (admin, alerts, auth, barcode, dashboard, deals,
                         favorites, importer, impact, inventory, jobs, manage,
                         marketplace, notifications, orders, profile, reports,
                         reviews, stores)

app = FastAPI(title="ShelfSense API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(stores.router)
app.include_router(inventory.router)
app.include_router(manage.router)
app.include_router(dashboard.router)
app.include_router(deals.router)
app.include_router(marketplace.router)
app.include_router(orders.router)
app.include_router(favorites.router)
app.include_router(notifications.router)
app.include_router(alerts.router)
app.include_router(jobs.router)
app.include_router(impact.router)
app.include_router(importer.router)
app.include_router(barcode.router)
app.include_router(reviews.router)
app.include_router(reports.router)
app.include_router(reports.admin_router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ShelfSense API"}