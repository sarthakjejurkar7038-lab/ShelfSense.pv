from fastapi import FastAPI

app = FastAPI(title="ShelfSense API")

@app.get("/health")
def health():
    return {"status": "ok", "service": "ShelfSense API"}