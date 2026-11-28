from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import health, calculations

app = FastAPI(title="FAB Engineering Assistant API", version="0.1.0",
              description="FAB HVAC / Exhaust / Duct engineering calculation API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(health.router, prefix="/api")
app.include_router(calculations.router, prefix="/api")

@app.get("/")
def root():
    return {"service": "FAB Engineering Assistant API", "status": "development"}
