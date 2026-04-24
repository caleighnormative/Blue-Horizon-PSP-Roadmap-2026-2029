import secrets

from fastapi import Header, HTTPException

from app.config import settings


async def require_internal_key(x_internal_api_key: str | None = Header(default=None)) -> None:
    """FastAPI dependency: validates X-Internal-Api-Key with constant-time compare.

    Supports key rotation via INTERNAL_API_KEY_NEXT:
      1. Set INTERNAL_API_KEY_NEXT to the new key (both old and new work)
      2. Update INTERNAL_API_KEY to the new key and clear INTERNAL_API_KEY_NEXT

    Applied as a router-level dependency so /health/* remains public.
    """
    if x_internal_api_key is None:
        raise HTTPException(status_code=401, detail="Unauthorized")

    current_key = settings.internal_api_key
    next_key = settings.internal_api_key_next

    if not current_key:
        raise HTTPException(status_code=503, detail="Internal auth not configured")

    valid = secrets.compare_digest(x_internal_api_key, current_key)
    if next_key:
        # OR — both keys valid during rotation window
        valid = valid or secrets.compare_digest(x_internal_api_key, next_key)

    if not valid:
        raise HTTPException(status_code=401, detail="Unauthorized")
