"""Health endpoint tests — gate for all subsequent issues."""

from unittest.mock import AsyncMock, patch

from httpx import AsyncClient


async def test_liveness(client: AsyncClient) -> None:
    """GET /health/live always returns 200 if the process is up."""
    response = await client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_readiness_with_db(client: AsyncClient) -> None:
    """GET /health/ready returns 200 when DB is reachable."""
    mock_session = AsyncMock()
    mock_session.execute = AsyncMock(return_value=None)
    mock_session.__aenter__ = AsyncMock(return_value=mock_session)
    mock_session.__aexit__ = AsyncMock(return_value=False)

    with patch("app.routers.health.AsyncSessionLocal", return_value=mock_session):
        response = await client.get("/health/ready")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"


async def test_readiness_db_down(client: AsyncClient) -> None:
    """GET /health/ready returns 503 when DB is unavailable — never 500."""
    mock_session = AsyncMock()
    mock_session.__aenter__ = AsyncMock(side_effect=Exception("connection refused"))
    mock_session.__aexit__ = AsyncMock(return_value=False)

    with patch("app.routers.health.AsyncSessionLocal", return_value=mock_session):
        response = await client.get("/health/ready")

    assert response.status_code == 503
    data = response.json()
    assert data["code"] == "health/db_unavailable"
    assert data["retryable"] is True
    assert "detail" not in data  # raw exception text must not leak from a public endpoint
