from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared SQLAlchemy declarative base.

    Python does NOT run migrations — Prisma owns the schema.
    Never call Base.metadata.create_all() or use Alembic.
    """
