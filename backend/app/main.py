from fastapi import FastAPI
from app.routers import (admin, auth, dashboard, deals, inventory,
                         marketplace, orders, stores)

app = FastAPI(title="ShelfSense API")
app.include_router(auth.router)
app.include_router(stores.router)
app.include_router(inventory.router)
app.include_router(dashboard.router)
app.include_router(deals.router)
app.include_router(marketplace.router)
app.include_router(orders.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ShelfSense API"}