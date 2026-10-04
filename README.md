# ShelfSense

Inventory, expiry management and local deals platform for Indian retailers.

## Status
Early development (MVP phase 1).

## Tech stack
Python, FastAPI, PostgreSQL, SQLAlchemy, Alembic, Next.js (frontend, later)

## Run locally
1. cd backend
2. python -m venv .venv, then activate it
3. pip install -r requirements.txt
4. copy .env.example to .env and fill in values
5. uvicorn app.main:app --reload
6. open http://127.0.0.1:8000/docs

## Run tests
cd backend, then run: pytest

## License
Proprietary. All rights reserved. See LICENSE.
