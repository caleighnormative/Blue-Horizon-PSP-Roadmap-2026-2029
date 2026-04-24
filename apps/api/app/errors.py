from pydantic import BaseModel


class ErrorResponse(BaseModel):
    """Structured error schema returned by all Python API error responses."""

    code: str  # machine-readable, e.g. "auth/invalid_key", "s3/not_found"
    message: str  # human-readable description
    request_id: str | None = None
    retryable: bool = False
