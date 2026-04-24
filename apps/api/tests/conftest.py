import asyncio
import os
import uuid
from collections.abc import AsyncGenerator, Callable
from pathlib import Path


def _load_dotenv(path: Path) -> None:
    """Load a .env file into os.environ without overriding values already set.

    Runs before pydantic-settings initialises so that apps/api/.env wins over
    the hardcoded CI fallbacks below.
    """
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


# Load apps/api/.env first so local overrides take effect before app imports.
_load_dotenv(Path(__file__).parent.parent / ".env")

# Fallbacks for CI (postgres service uses these credentials).
os.environ.setdefault(
    "DATABASE_URL", "postgresql://normative:localdev1234@localhost:5432/normative-stack"
)
os.environ.setdefault("INTERNAL_API_KEY", "test-key")

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.document import Document  # noqa: E402
from app.models.user import User  # noqa: E402


@pytest.fixture(scope="session")
def event_loop():
    """Session-scoped event loop so all async tests share one loop.

    The SQLAlchemy async engine is a module-level singleton whose asyncpg
    connection pool is bound to one event loop. Without a shared loop, each
    test function gets a new loop, making the pool's connections stale and
    causing RuntimeError: Future attached to a different loop.
    """
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
async def client() -> AsyncClient:
    """Async HTTP client wired to the FastAPI app (no real network)."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest.fixture
async def db_session() -> AsyncSession:
    """Transactional DB session that rolls back after each test, leaving the DB clean.

    Use this fixture in tests that read or write real rows so they don't bleed state
    into other tests. The connection is rolled back (not committed) when the test ends.
    """
    async with engine.connect() as conn:
        await conn.begin()
        async with AsyncSession(bind=conn, expire_on_commit=False) as session:
            yield session
        await conn.rollback()


@pytest.fixture
async def document_factory() -> AsyncGenerator[Callable[..., Document], None]:
    """Factory that commits real Document rows and cleans up after the test.

    Creates a dedicated test user (id="__test_user__") on first call. All
    created documents (and their DocumentChunks via cascade) are deleted in
    teardown, then the test user is removed.

    Usage::

        async def test_something(client, document_factory):
            doc = await document_factory(
                uploadStatus=UploadStatus.PROCESSING,
                content="some text",
            )
    """
    _TEST_USER_ID = "__test_user__"
    created_ids: list[str] = []

    async with AsyncSessionLocal() as session:
        user = await session.get(User, _TEST_USER_ID)
        if user is None:
            session.add(User(id=_TEST_USER_ID))
            await session.commit()

    async def _create(**kwargs: object) -> Document:
        kwargs.setdefault("userId", _TEST_USER_ID)
        kwargs.setdefault("title", "test document")
        kwargs.setdefault("filename", "test.txt")
        kwargs.setdefault("filesize", 100)
        kwargs.setdefault("mimeType", "text/plain")
        kwargs.setdefault("key", f"test/{uuid.uuid4()}.txt")
        async with AsyncSessionLocal() as session:
            doc = Document(**kwargs)
            session.add(doc)
            await session.commit()
            await session.refresh(doc)
        created_ids.append(doc.id)
        return doc

    yield _create

    async with AsyncSessionLocal() as session:
        for doc_id in created_ids:
            doc = await session.get(Document, doc_id)
            if doc:
                await session.delete(doc)
        await session.commit()

    async with AsyncSessionLocal() as session:
        user = await session.get(User, _TEST_USER_ID)
        if user:
            await session.delete(user)
            await session.commit()
