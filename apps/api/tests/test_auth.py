"""Internal auth middleware tests."""

from httpx import AsyncClient


async def test_protected_route_missing_key(client: AsyncClient) -> None:
    """Routes protected by require_internal_key return 401 when header is absent."""
    response = await client.get("/files/some-key/signed-url")
    assert response.status_code == 401


async def test_protected_route_wrong_key(client: AsyncClient) -> None:
    """Routes protected by require_internal_key return 401 on wrong key."""
    response = await client.get(
        "/files/some-key/signed-url",
        headers={"X-Internal-Api-Key": "wrong-key"},
    )
    assert response.status_code == 401


async def test_health_is_public(client: AsyncClient) -> None:
    """Health endpoints must NOT require auth."""
    response = await client.get("/health/live")
    assert response.status_code == 200
