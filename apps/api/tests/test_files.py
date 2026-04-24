"""Files router tests — S3 error mapping, Range streaming, auth."""

from unittest.mock import MagicMock, patch

from botocore.exceptions import ClientError
from httpx import AsyncClient

AUTH = {"X-Internal-Api-Key": "test-key"}


def _s3_error(code: str) -> ClientError:
    return ClientError({"Error": {"Code": code, "Message": "test error"}}, "operation")


def _mock_s3(method: str, **kwargs):
    """Context manager that patches _s3_client() and configures one method."""
    mock_s3 = MagicMock()
    fn = getattr(mock_s3, method)
    for k, v in kwargs.items():
        if k == "side_effect":
            fn.side_effect = v
        elif k == "return_value":
            fn.return_value = v
    return patch("app.routers.files._s3_client", return_value=mock_s3)


# ── Signed download URL ───────────────────────────────────────────────────────


async def test_signed_url_returns_url(client: AsyncClient) -> None:
    with _mock_s3("generate_presigned_url", return_value="https://s3.example.com/signed"):
        response = await client.get("/files/org/file.pdf/signed-url", headers=AUTH)
    assert response.status_code == 200
    data = response.json()
    assert data["url"] == "https://s3.example.com/signed"
    assert data["expires_in"] == 900


async def test_signed_url_not_found(client: AsyncClient) -> None:
    with _mock_s3("generate_presigned_url", side_effect=_s3_error("NoSuchKey")):
        response = await client.get("/files/missing.pdf/signed-url", headers=AUTH)
    assert response.status_code == 404
    assert response.json()["code"] == "http/404"


async def test_signed_url_access_denied(client: AsyncClient) -> None:
    with _mock_s3("generate_presigned_url", side_effect=_s3_error("AccessDenied")):
        response = await client.get("/files/private.pdf/signed-url", headers=AUTH)
    assert response.status_code == 403
    assert response.json()["code"] == "http/403"


async def test_signed_url_transient_s3_error(client: AsyncClient) -> None:
    with _mock_s3("generate_presigned_url", side_effect=_s3_error("InternalError")):
        response = await client.get("/files/file.pdf/signed-url", headers=AUTH)
    assert response.status_code == 502
    assert response.json()["retryable"] is True


# ── Signed upload URL ─────────────────────────────────────────────────────────


async def test_upload_url_returns_url(client: AsyncClient) -> None:
    with _mock_s3("generate_presigned_url", return_value="https://s3.example.com/upload"):
        response = await client.post(
            "/files/upload-url",
            json={"key": "org/upload.pdf", "content_type": "application/pdf"},
            headers=AUTH,
        )
    assert response.status_code == 200
    data = response.json()
    assert data["url"] == "https://s3.example.com/upload"
    assert data["key"] == "org/upload.pdf"


# ── Stream ────────────────────────────────────────────────────────────────────


async def test_stream_200_without_range(client: AsyncClient) -> None:
    mock_body = MagicMock()
    mock_body.read.side_effect = [b"hello world", b""]
    s3_resp = {"Body": mock_body, "ContentType": "text/plain", "ContentLength": 11}

    with _mock_s3("get_object", return_value=s3_resp):
        response = await client.get("/files/org/file.txt/stream", headers=AUTH)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/plain")
    assert response.content == b"hello world"


async def test_stream_206_with_range_header(client: AsyncClient) -> None:
    mock_body = MagicMock()
    mock_body.read.side_effect = [b"partial", b""]
    s3_resp = {
        "Body": mock_body,
        "ContentType": "application/pdf",
        "ContentLength": 7,
        "ContentRange": "bytes 0-6/1024",
    }

    with _mock_s3("get_object", return_value=s3_resp):
        response = await client.get(
            "/files/org/file.pdf/stream",
            headers={**AUTH, "Range": "bytes=0-6"},
        )

    assert response.status_code == 206
    assert response.headers.get("content-range") == "bytes 0-6/1024"
    assert response.content == b"partial"


async def test_stream_not_found(client: AsyncClient) -> None:
    with _mock_s3("get_object", side_effect=_s3_error("NoSuchKey")):
        response = await client.get("/files/missing.pdf/stream", headers=AUTH)
    assert response.status_code == 404
    assert response.json()["code"] == "http/404"


async def test_stream_access_denied(client: AsyncClient) -> None:
    with _mock_s3("get_object", side_effect=_s3_error("AccessDenied")):
        response = await client.get("/files/private.pdf/stream", headers=AUTH)
    assert response.status_code == 403


async def test_stream_transient_s3_error(client: AsyncClient) -> None:
    with _mock_s3("get_object", side_effect=_s3_error("ServiceUnavailable")):
        response = await client.get("/files/file.pdf/stream", headers=AUTH)
    assert response.status_code == 502
    assert response.json()["retryable"] is True
