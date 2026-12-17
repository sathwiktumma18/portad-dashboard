from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from portad_backend.api.v1.router import api_router
from portad_backend.config.settings import settings
from portad_backend.db.session import (
    DatabaseConfigurationError,
    DatabaseConnectionError,
    check_database_readiness,
)
from portad_backend.errors.handlers import register_exception_handlers
from portad_backend.middleware.request_id import RequestIDMiddleware

app = FastAPI(
    title=settings.app_name,
    description="Backend API for the PortaD Dashboard",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://portad.vishmuka.in",
    ],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.add_middleware(RequestIDMiddleware)
register_exception_handlers(app)

app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.get("/healthz", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "service": "portad-backend",
    }


@app.get("/readyz", tags=["Health"])
def readiness_check():
    try:
        check_database_readiness()
    except DatabaseConfigurationError, DatabaseConnectionError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service unavailable",
        ) from None

    return {
        "status": "ready",
        "service": "portad-backend",
    }
