from fastapi import APIRouter
from sqlalchemy import text

from app.database import AsyncSessionLocal
from app.errors import ErrorResponse

router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
async def liveness() -> dict:
    """Process is up. Used by Heroku and load balancers."""
    return {"status": "ok"}


@router.get(
    "/ready",
    responses={503: {"model": ErrorResponse, "description": "Service not ready"}},
)
async def readiness():
    """DB connectivity check. Returns 503 when DB is unavailable (proper readiness gate)."""
    from fastapi.responses import JSONResponse

    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception:
        return JSONResponse(
            status_code=503,
            content=ErrorResponse(
                code="health/db_unavailable",
                message="Database is unavailable",
                request_id=None,
                retryable=True,
            ).model_dump(),
        )
