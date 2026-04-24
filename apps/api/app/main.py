from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from app.config import settings
from app.database import engine
from app.errors import ErrorResponse
from app.routers import demo, files, health, tasks

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle hooks."""
    # Startup
    from app.observability.langsmith import log_langsmith_status
    from app.observability.logging import configure_logging
    from app.observability.sentry import init_sentry

    configure_logging()
    init_sentry()
    log_langsmith_status()
    logger.info("normative-api started", env=settings.env)

    yield

    # Shutdown
    await engine.dispose()
    logger.info("normative-api stopped")


_is_prod = settings.env == "production"
app = FastAPI(
    title="Normative API",
    version="0.1.0",
    lifespan=lifespan,
    # Disable all schema/docs endpoints in production — openapi_url must also be
    # set to None, otherwise /openapi.json remains publicly accessible even when
    # the Swagger UI is disabled via docs_url=None.
    docs_url=None if _is_prod else "/docs",
    openapi_url=None if _is_prod else "/openapi.json",
    redoc_url=None,
)


# ── Exception handlers ────────────────────────────────────────────────────────


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """Convert FastAPI HTTPException to ErrorResponse so all errors share the same shape."""
    request_id = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            code=f"http/{exc.status_code}",
            message=str(exc.detail),
            request_id=request_id,
            retryable=exc.status_code >= 500,
        ).model_dump(),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    logger.exception("Unhandled exception", request_id=request_id, path=request.url.path)
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            code="internal/server_error",
            message="An unexpected error occurred.",
            request_id=request_id,
            retryable=True,
        ).model_dump(),
    )


# ── Middleware ────────────────────────────────────────────────────────────────

from app.observability.middleware import RequestIdMiddleware  # noqa: E402

app.add_middleware(RequestIdMiddleware)


# ── Routers ───────────────────────────────────────────────────────────────────

app.include_router(health.router)
app.include_router(files.router)
app.include_router(tasks.router)
app.include_router(demo.router)


def export_openapi() -> str:
    """Export OpenAPI schema as JSON string. Used by CI to generate committed artifact."""
    import json

    return json.dumps(app.openapi(), indent=2)
