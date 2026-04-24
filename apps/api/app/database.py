from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings

_connect_args: dict = {"command_timeout": 10}  # 10s statement timeout
if settings.is_pgbouncer:
    # PgBouncer transaction/session pooling doesn't support asyncpg named prepared
    # statements — disable the cache to avoid DuplicatePreparedStatementError.
    _connect_args["statement_cache_size"] = 0

engine = create_async_engine(
    settings.async_database_url,
    echo=False,
    pool_pre_ping=True,  # validate connections before use
    pool_size=5,
    max_overflow=10,
    connect_args=_connect_args,
)

AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session
