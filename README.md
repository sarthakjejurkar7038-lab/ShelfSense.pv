# ShelfSense

Inventory, expiry management and local deals platform for Indian retailers.
Helps stores find products close to expiry, discount them, and sell them
to nearby customers before they become waste.

## Status
Early development: backend skeleton.

## Tech stack
- Backend: Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- Frontend: Next.js (TypeScript), Tailwind (planned)

## Project structure
- `backend/`  FastAPI API
- `frontend/` Next.js app (planned)
- `docs/`     documentation

## Run the backend locally
1. `cd backend`
2. Create and activate a virtual environment
3. `pip install -r requirements.txt`
4. `uvicorn app.main:app --reload`
5. Open http://127.0.0.1:8000/docs

## License
Proprietary. All rights reserved. See LICENSE.
