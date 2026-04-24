"""S3 file operations — signed URLs and streaming proxy."""

from collections.abc import AsyncIterator

import anyio
import boto3
import structlog
from botocore.config import Config
from botocore.exceptions import ClientError
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.config import settings
from app.middleware.auth import require_internal_key

logger = structlog.get_logger()

router = APIRouter(
    prefix="/files",
    tags=["files"],
    dependencies=[Depends(require_internal_key)],
)

_BOTO_CONFIG = Config(
    connect_timeout=5,
    read_timeout=30,
    retries={"max_attempts": 2},
)
_SIGNED_URL_EXPIRY = 900  # 15 minutes
_STREAM_CHUNK_SIZE = 1024 * 64  # 64 KB


def _s3_client():
    return boto3.client(
        "s3",
        region_name=settings.aws_region,
        aws_access_key_id=settings.aws_access_key_id,
        aws_secret_access_key=settings.aws_secret_access_key,
        config=_BOTO_CONFIG,
    )


def _bucket_name() -> str:
    env = settings.aws_bucket_env_name
    base = settings.aws_bucket_name
    return f"{base}-{env}" if env and env != "local" else base


def _map_s3_error(exc: ClientError) -> HTTPException:
    """Convert S3 ClientError to a deterministic HTTP error."""
    code = exc.response["Error"]["Code"]
    if code in ("NoSuchKey", "404"):
        return HTTPException(status_code=404, detail="File not found")
    if code in ("AccessDenied", "403"):
        return HTTPException(status_code=403, detail="Access denied")
    logger.exception("Transient S3 error", error_code=code)
    return HTTPException(status_code=502, detail="Storage service error. Retryable.")


# ── Endpoints ─────────────────────────────────────────────────────────────────


@router.get("/{key:path}/signed-url")
async def get_signed_download_url(key: str) -> dict:
    """Generate a pre-signed S3 download URL (15-minute expiry)."""
    s3 = _s3_client()
    try:
        url = s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": _bucket_name(), "Key": key},
            ExpiresIn=_SIGNED_URL_EXPIRY,
        )
    except ClientError as exc:
        raise _map_s3_error(exc) from exc

    return {"url": url, "expires_in": _SIGNED_URL_EXPIRY}


class UploadUrlRequest(BaseModel):
    key: str
    content_type: str = "application/octet-stream"


@router.post("/upload-url")
async def get_signed_upload_url(body: UploadUrlRequest) -> dict:
    """Generate a pre-signed S3 upload URL for direct browser upload."""
    s3 = _s3_client()
    try:
        url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": _bucket_name(),
                "Key": body.key,
                "ContentType": body.content_type,
            },
            ExpiresIn=_SIGNED_URL_EXPIRY,
        )
    except ClientError as exc:
        raise _map_s3_error(exc) from exc

    return {"url": url, "key": body.key, "expires_in": _SIGNED_URL_EXPIRY}


@router.get("/{key:path}/stream")
async def stream_file(key: str, request: Request) -> StreamingResponse:
    """Stream an S3 object, supporting Range requests (HTTP 206)."""
    s3 = _s3_client()
    get_params: dict = {"Bucket": _bucket_name(), "Key": key}

    range_header = request.headers.get("range")
    if range_header:
        get_params["Range"] = range_header

    try:
        s3_response = s3.get_object(**get_params)
    except ClientError as exc:
        raise _map_s3_error(exc) from exc

    content_type = s3_response.get("ContentType", "application/octet-stream")
    content_length = s3_response.get("ContentLength")
    content_range = s3_response.get("ContentRange")

    async def _iter_chunks() -> AsyncIterator[bytes]:
        body = s3_response["Body"]
        while True:
            chunk = await anyio.to_thread.run_sync(lambda: body.read(_STREAM_CHUNK_SIZE))
            if not chunk:
                break
            yield chunk

    status_code = 206 if range_header else 200
    headers = {}
    if content_length is not None:
        headers["Content-Length"] = str(content_length)
    if content_range:
        headers["Content-Range"] = content_range

    return StreamingResponse(
        _iter_chunks(),
        status_code=status_code,
        media_type=content_type,
        headers=headers,
    )
