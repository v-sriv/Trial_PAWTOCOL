"""PAWTOCOL FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router as v1_router
from app.core.config import API_V1_PREFIX, get_settings

settings = get_settings()

app = FastAPI(
    title="PAWTOCOL API",
    version="1.0.0",
    description="Multi-location pet-care operations platform",
    docs_url="/docs" if settings.docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.docs_enabled else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(v1_router, prefix=API_V1_PREFIX)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    """Lightweight liveness check; intentionally exposes no DB or secret details."""
    return {"status": "ok"}
