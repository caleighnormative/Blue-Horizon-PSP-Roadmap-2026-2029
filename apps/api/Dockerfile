# syntax=docker/dockerfile:1
# Multi-stage Python build for normative API service.
# Uses python:3.12-slim (not alpine) to avoid binary wheel issues.

# ── Stage 1: Install dependencies ──────────────────────────────────────────────
FROM python:3.12-slim AS builder
RUN pip install uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

# ── Stage 2: Lean production runner (non-root) ─────────────────────────────────
FROM python:3.12-slim AS runner
RUN groupadd -r appuser && useradd -r -g appuser appuser
WORKDIR /app
COPY --from=builder /app/.venv .venv
COPY app/ app/
ENV PATH="/app/.venv/bin:$PATH"
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
