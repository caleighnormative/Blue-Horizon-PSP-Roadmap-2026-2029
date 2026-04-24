"""Mirrors Prisma DocumentChunk model with pgvector embedding column."""

import uuid
from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

EMBEDDING_DIMENSIONS = 1536  # OpenAI text-embedding-3-small


class DocumentChunk(Base):
    __tablename__ = "DocumentChunk"

    # Prisma stores all String @id fields as TEXT — use String, not native UUID type.
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    documentId: Mapped[str] = mapped_column(
        String,
        ForeignKey("Document.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    userId: Mapped[str | None] = mapped_column(
        String, ForeignKey("User.id"), nullable=True, index=True
    )
    orgId: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(
        Vector(EMBEDDING_DIMENSIONS), nullable=True
    )
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updatedAt: Mapped[datetime] = mapped_column(
        # @updatedAt in Prisma has no DB-level DEFAULT — inject via default=, not server_default=.
        DateTime(timezone=True),
        default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    document: Mapped["Document"] = relationship(  # noqa: F821
        "Document", back_populates="chunks"
    )
    user: Mapped["User"] = relationship("User", back_populates="document_chunks")  # noqa: F821
