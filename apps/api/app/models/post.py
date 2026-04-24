"""Mirrors Prisma Post model."""

import uuid

from sqlalchemy import Boolean, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Post(Base):
    __tablename__ = "Post"

    # Prisma String @id maps to TEXT in Postgres — use String, not native UUID type.
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    userId: Mapped[str | None] = mapped_column(
        String, ForeignKey("User.id"), nullable=True, index=True
    )
    orgId: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    title: Mapped[str | None] = mapped_column(String, nullable=True)
    text: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(String, nullable=True)
    html: Mapped[str | None] = mapped_column(Text, nullable=True)
    cleanContent: Mapped[str | None] = mapped_column(Text, nullable=True)
    hasCleanContent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="posts")  # noqa: F821
