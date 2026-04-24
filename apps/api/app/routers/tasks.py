"""Background task queue endpoints — called by QStash webhook delivery."""

from datetime import UTC, datetime

import structlog
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from openai import AsyncOpenAI
from pydantic import BaseModel, ValidationError, model_validator
from qstash import Receiver
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.middleware.auth import require_internal_key
from app.models.document import Document, UploadStatus
from app.models.document_chunk import DocumentChunk

logger = structlog.get_logger()

router = APIRouter(
    prefix="/tasks",
    tags=["tasks"],
    dependencies=[Depends(require_internal_key)],
)


def _get_qstash_receiver() -> Receiver:
    return Receiver(
        current_signing_key=settings.qstash_current_signing_key,
        next_signing_key=settings.qstash_next_signing_key,
    )


async def _verify_qstash_signature(request: Request) -> bytes:
    """Verify QStash signature against the raw request body."""
    body = await request.body()

    if not settings.qstash_current_signing_key:
        # Skip verification in development if keys not configured
        if settings.env != "production":
            return body
        raise HTTPException(status_code=503, detail="QStash signing keys not configured")

    receiver = _get_qstash_receiver()
    try:
        receiver.verify(
            signature=request.headers.get("upstash-signature", ""),
            body=body.decode(),
            url=str(request.url),
        )
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid QStash signature")

    return body


def _chunk_text(text: str, chunk_size: int, chunk_overlap: int) -> list[str]:
    """Split text into overlapping fixed-size character chunks.

    Caller must ensure chunk_size > 0 and chunk_overlap < chunk_size
    (enforced by GenerateEmbeddingsPayload.validate_chunk_params).
    """
    if not text:
        return []
    chunks: list[str] = []
    start = 0
    stride = chunk_size - chunk_overlap  # > 0 guaranteed by validation
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunks.append(text[start:end])
        if end == len(text):
            break
        start += stride
    return chunks


class ProcessDocumentPayload(BaseModel):
    document_id: str
    user_id: str
    org_id: str | None = None


class GenerateEmbeddingsPayload(BaseModel):
    document_id: str
    user_id: str
    org_id: str | None = None
    chunk_size: int = 1000
    chunk_overlap: int = 200

    @model_validator(mode="after")
    def validate_chunk_params(self) -> "GenerateEmbeddingsPayload":
        if self.chunk_size <= 0:
            raise ValueError("chunk_size must be greater than 0")
        if not (0 <= self.chunk_overlap < self.chunk_size):
            raise ValueError("chunk_overlap must be >= 0 and < chunk_size")
        return self


@router.post("/process-document")
async def process_document(
    request: Request,
    upstash_message_id: str | None = Header(None, alias="upstash-message-id"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Receive QStash message to parse a document and generate embeddings.

    Idempotent: skips if document is already PROCESSED.
    """
    body = await _verify_qstash_signature(request)
    try:
        payload = ProcessDocumentPayload.model_validate_json(body)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors()) from exc

    log = logger.bind(
        document_id=payload.document_id,
        user_id=payload.user_id,
        message_id=upstash_message_id,
    )

    # Idempotency check
    result = await db.execute(select(Document).where(Document.id == payload.document_id))
    doc = result.scalar_one_or_none()

    if doc is None:
        log.warning("Document not found")
        return {"status": "skipped", "reason": "document_not_found"}

    if doc.uploadStatus == UploadStatus.PROCESSED:
        log.info("Document already processed — skipping")
        return {"status": "skipped", "reason": "already_processed"}

    # Mark as PROCESSING
    await db.execute(
        update(Document)
        .where(Document.id == payload.document_id)
        .values(uploadStatus=UploadStatus.PROCESSING)
    )
    await db.commit()
    log.info("Document processing started")

    try:
        # TODO: Implement content extraction here using the Anthropic SDK.
        # Suggested approach: stream the S3 file, extract text (pdfplumber for PDFs,
        # plain read for .txt/.md), then use anthropic.AsyncAnthropic to summarise or
        # clean the content and write it to doc.content.
        # Documents MUST NOT be marked PROCESSED before content is extracted.
        # generate_embeddings silently skips docs with empty content, which means
        # marking PROCESSED here would create false-success state: PROCESSED, no embeddings.
        # Until extraction is implemented, mark FAILED so the document can be retried.
        await db.execute(
            update(Document)
            .where(Document.id == payload.document_id)
            .values(
                uploadStatus=UploadStatus.FAILED,
                failureReason="content_extraction_not_implemented",
                processedAt=datetime.now(UTC),
            )
        )
        await db.commit()
        log.warning("Document marked FAILED — content extraction not yet implemented")
        return {"status": "skipped", "reason": "content_extraction_not_implemented"}

    except Exception as exc:
        log.exception("Document processing failed")
        await db.execute(
            update(Document)
            .where(Document.id == payload.document_id)
            .values(
                uploadStatus=UploadStatus.FAILED,
                failureReason=str(exc),
                processedAt=datetime.now(UTC),
            )
        )
        await db.commit()
        raise HTTPException(status_code=500, detail="Processing failed") from exc


@router.post("/generate-embeddings")
async def generate_embeddings(
    request: Request,
    upstash_message_id: str | None = Header(None, alias="upstash-message-id"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Receive QStash message to generate pgvector embeddings for a document's chunks.

    Uses INSERT ... ON CONFLICT to handle redelivery safely.
    """
    body = await _verify_qstash_signature(request)
    try:
        payload = GenerateEmbeddingsPayload.model_validate_json(body)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors()) from exc

    log = logger.bind(
        document_id=payload.document_id,
        user_id=payload.user_id,
        message_id=upstash_message_id,
    )

    result = await db.execute(select(Document).where(Document.id == payload.document_id))
    doc = result.scalar_one_or_none()

    if doc is None:
        log.warning("Document not found for embedding generation")
        return {"status": "skipped", "reason": "document_not_found"}

    if not doc.content:
        log.warning("Document has no content to embed")
        return {"status": "skipped", "reason": "no_content"}

    chunks = _chunk_text(doc.content, payload.chunk_size, payload.chunk_overlap)
    log.info("Generating embeddings", chunk_count=len(chunks))

    # Call OpenAI embeddings API (text-embedding-3-small = 1536 dims, matches DocumentChunk schema).
    # For generation tasks (content extraction, summarisation) use the anthropic SDK instead —
    # see process_document above.
    openai_client = AsyncOpenAI(api_key=settings.openai_api_key)
    try:
        embedding_response = await openai_client.embeddings.create(
            model="text-embedding-3-small",
            input=chunks,
        )
    except Exception as exc:
        log.exception("OpenAI embeddings API error")
        raise HTTPException(status_code=502, detail="Embeddings service error. Retryable.") from exc

    # Idempotent upsert: delete stale chunks then re-insert.
    # Safe on QStash redelivery — document content is the source of truth.
    await db.execute(delete(DocumentChunk).where(DocumentChunk.documentId == doc.id))
    for text, emb in zip(chunks, embedding_response.data):
        db.add(
            DocumentChunk(
                documentId=doc.id,
                userId=doc.userId,
                orgId=doc.orgId,
                content=text,
                embedding=emb.embedding,
            )
        )
    await db.commit()

    log.info("Embeddings stored", chunk_count=len(chunks))
    return {"status": "ok", "document_id": payload.document_id, "chunk_count": len(chunks)}
