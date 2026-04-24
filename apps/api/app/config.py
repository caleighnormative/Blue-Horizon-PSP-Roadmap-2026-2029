from functools import lru_cache
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # ── Environment ──────────────────────────────────────────────────────────
    env: str = "development"  # "development" | "production"

    # ── Database ─────────────────────────────────────────────────────────────
    # Heroku Postgres sets DATABASE_URL with postgresql:// scheme.
    # asyncpg requires postgresql+asyncpg:// — converted via property below.
    database_url: str

    @property
    def async_database_url(self) -> str:
        """Return a postgresql+asyncpg:// URL suitable for SQLAlchemy async engine.

        Handles two Supabase-specific quirks:
        - postgres:// scheme → postgresql+asyncpg://
        - ?pgbouncer=true query param stripped (asyncpg doesn't accept it;
          use the direct connection URL, not the PgBouncer pooler, for asyncpg)
        """
        url = self.database_url
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        if not url.startswith("postgresql+asyncpg://"):
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)

        # Strip pgbouncer=true — asyncpg rejects unknown connect() kwargs.
        parsed = urlparse(url)
        if parsed.query:
            qs = {k: v for k, v in parse_qs(parsed.query).items() if k != "pgbouncer"}
            url = urlunparse(parsed._replace(query=urlencode(qs, doseq=True)))

        return url

    @property
    def is_pgbouncer(self) -> bool:
        """True when DATABASE_URL targets a PgBouncer pooler (e.g. Supabase pooler URL).

        Used by database.py to disable asyncpg prepared-statement caching, which is
        incompatible with PgBouncer transaction/session pooling.
        """
        parsed = urlparse(self.database_url)
        return "true" in parse_qs(parsed.query).get("pgbouncer", [])

    # ── Internal auth ────────────────────────────────────────────────────────
    internal_api_key: str = ""
    internal_api_key_next: str = ""  # rotation: set new key, then swap

    # ── Observability ────────────────────────────────────────────────────────
    sentry_dsn: str = ""
    langsmith_api_key: str = ""
    langsmith_project: str = "normative-stack"
    langsmith_tracing: str = "false"

    # ── AWS / S3 ─────────────────────────────────────────────────────────────
    aws_region: str = "us-east-1"
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_bucket_name: str = ""
    aws_bucket_env_name: str = "local"

    # ── QStash ───────────────────────────────────────────────────────────────
    qstash_current_signing_key: str = ""
    qstash_next_signing_key: str = ""

    # ── AI ───────────────────────────────────────────────────────────────────
    openai_api_key: str = ""
    anthropic_api_key: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
