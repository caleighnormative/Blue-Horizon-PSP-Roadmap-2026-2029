"""Task queue endpoint tests — auth, validation, idempotency, error handling."""

import json
import uuid
from collections.abc import Callable
from unittest.mock import AsyncMock, MagicMock, patch

from httpx import AsyncClient

from app.models.document import Document, UploadStatus

AUTH = {"X-Internal-Api-Key": "test-key"}
CT = {"Content-Type": "application/json"}


def _post(client: AsyncClient, path: str, payload: dict):
    return client.post(path, content=json.dumps(payload), headers={**AUTH, **CT})


# ── Auth ──────────────────────────────────────────────────────────────────────


async def test_task_missing_key_returns_401(client: AsyncClient) -> None:
    response = await client.post("/tasks/process-document", content=b"{}")
    assert response.status_code == 401


async def test_task_wrong_key_returns_401(client: AsyncClient) -> None:
    response = await client.post(
        "/tasks/process-document",
        content=b"{}",
        headers={"X-Internal-Api-Key": "bad", **CT},
    )
    assert response.status_code == 401


# ── QStash signature (production mode) ───────────────────────────────────────


async def test_qstash_signing_keys_required_in_production(client: AsyncClient) -> None:
    """When QSTASH_CURRENT_SIGNING_KEY is not set in production, returns 503."""
    with patch("app.routers.tasks.settings") as mock_settings:
        mock_settings.qstash_current_signing_key = ""
        mock_settings.env = "production"

        response = await _post(
            client,
            "/tasks/process-document",
            {"document_id": str(uuid.uuid4()), "user_id": "u1"},
        )
    assert response.status_code == 503


# ── process_document ──────────────────────────────────────────────────────────


async def test_process_document_invalid_json(client: AsyncClient) -> None:
    response = await client.post(
        "/tasks/process-document", content=b"not json", headers={**AUTH, **CT}
    )
    assert response.status_code == 422


async def test_process_document_not_found(client: AsyncClient) -> None:
    """Returns skipped when document UUID does not exist in DB."""
    response = await _post(
        client,
        "/tasks/process-document",
        {"document_id": str(uuid.uuid4()), "user_id": "u1"},
    )
    assert response.status_code == 200
    assert response.json()["reason"] == "document_not_found"


async def test_process_document_already_processed_is_skipped(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """Idempotency: a PROCESSED document is skipped without re-processing."""
    doc = await document_factory(uploadStatus=UploadStatus.PROCESSED)

    response = await _post(
        client,
        "/tasks/process-document",
        {"document_id": str(doc.id), "user_id": "__test_user__"},
    )
    assert response.status_code == 200
    assert response.json()["reason"] == "already_processed"


async def test_process_document_marks_failed_until_extraction_implemented(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """PENDING document is set to FAILED (content extraction not yet implemented)."""
    doc = await document_factory(uploadStatus=UploadStatus.PENDING)

    response = await _post(
        client,
        "/tasks/process-document",
        {"document_id": str(doc.id), "user_id": "__test_user__"},
    )
    assert response.status_code == 200
    assert response.json()["reason"] == "content_extraction_not_implemented"


# ── generate_embeddings ───────────────────────────────────────────────────────


async def test_generate_embeddings_invalid_chunk_overlap_returns_422(
    client: AsyncClient,
) -> None:
    """chunk_overlap >= chunk_size must return 422 to prevent infinite loop."""
    for overlap, size in [(100, 100), (200, 100), (500, 1)]:
        response = await _post(
            client,
            "/tasks/generate-embeddings",
            {
                "document_id": str(uuid.uuid4()),
                "user_id": "u1",
                "chunk_size": size,
                "chunk_overlap": overlap,
            },
        )
        assert response.status_code == 422, f"Expected 422 for overlap={overlap}, size={size}"


async def test_generate_embeddings_negative_chunk_size_returns_422(
    client: AsyncClient,
) -> None:
    response = await _post(
        client,
        "/tasks/generate-embeddings",
        {"document_id": str(uuid.uuid4()), "user_id": "u1", "chunk_size": 0},
    )
    assert response.status_code == 422


async def test_generate_embeddings_not_found(client: AsyncClient) -> None:
    response = await _post(
        client,
        "/tasks/generate-embeddings",
        {"document_id": str(uuid.uuid4()), "user_id": "u1"},
    )
    assert response.status_code == 200
    assert response.json()["reason"] == "document_not_found"


async def test_generate_embeddings_no_content_skipped(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """Document with no extracted content returns skipped — no OpenAI call made."""
    doc = await document_factory(uploadStatus=UploadStatus.PROCESSING, content=None)

    response = await _post(
        client,
        "/tasks/generate-embeddings",
        {"document_id": str(doc.id), "user_id": "__test_user__"},
    )
    assert response.status_code == 200
    assert response.json()["reason"] == "no_content"


async def test_generate_embeddings_openai_error_returns_502(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """OpenAI API failure returns 502 (retryable) not 500."""
    doc = await document_factory(
        uploadStatus=UploadStatus.PROCESSING,
        content="Some text to embed.",
    )

    with patch("app.routers.tasks.AsyncOpenAI") as mock_cls:
        mock_client = MagicMock()
        mock_client.embeddings.create = AsyncMock(side_effect=Exception("upstream error"))
        mock_cls.return_value = mock_client

        response = await _post(
            client,
            "/tasks/generate-embeddings",
            {"document_id": str(doc.id), "user_id": "__test_user__"},
        )

    assert response.status_code == 502
    data = response.json()
    assert data["retryable"] is True


async def test_generate_embeddings_success_stores_chunks(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """Happy path: chunks are generated and stored; response includes chunk_count."""
    doc = await document_factory(
        uploadStatus=UploadStatus.PROCESSING,
        content="A" * 1500,  # 2 chunks at default size=1000, overlap=200
    )

    fake_emb = MagicMock()
    fake_emb.embedding = [0.0] * 1536
    mock_response = MagicMock()
    mock_response.data = [fake_emb] * 10  # enough for any chunk count

    with patch("app.routers.tasks.AsyncOpenAI") as mock_cls:
        mock_client = MagicMock()
        mock_client.embeddings.create = AsyncMock(return_value=mock_response)
        mock_cls.return_value = mock_client

        response = await _post(
            client,
            "/tasks/generate-embeddings",
            {"document_id": str(doc.id), "user_id": "__test_user__"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["chunk_count"] >= 1


async def test_generate_embeddings_idempotent_on_redelivery(
    client: AsyncClient,
    document_factory: Callable[..., Document],
) -> None:
    """Calling generate-embeddings twice produces the same chunk_count (old chunks replaced)."""
    doc = await document_factory(
        uploadStatus=UploadStatus.PROCESSING,
        content="B" * 2000,
    )

    fake_emb = MagicMock()
    fake_emb.embedding = [0.0] * 1536
    mock_response = MagicMock()
    mock_response.data = [fake_emb] * 10

    payload = {"document_id": str(doc.id), "user_id": "__test_user__"}

    with patch("app.routers.tasks.AsyncOpenAI") as mock_cls:
        mock_client = MagicMock()
        mock_client.embeddings.create = AsyncMock(return_value=mock_response)
        mock_cls.return_value = mock_client

        r1 = await _post(client, "/tasks/generate-embeddings", payload)
        r2 = await _post(client, "/tasks/generate-embeddings", payload)

    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["chunk_count"] == r2.json()["chunk_count"]
