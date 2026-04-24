# syntax=docker/dockerfile:1
#
# Multi-stage Rust build using cargo-chef for optimal layer caching.
#
# Layer cache strategy:
#   chef:    Install cargo-chef once. Cached unless Rust version changes.
#   planner: cargo chef prepare → recipe.json from Cargo.toml + Cargo.lock.
#            Only invalidated when dependencies change.
#   builder: cargo chef cook --release (deps only) → cached dep layer.
#            Then COPY src/ and cargo build --release.
#            Source changes don't invalidate the dep compile layer.
#   runner:  debian:bookworm-slim, non-root user, binary only.
#
# Use debian:bookworm-slim (not alpine/musl) to avoid glibc/openssl
# compatibility issues with crates that link system libraries.

FROM lukemathwalker/cargo-chef:latest-rust-1.88-slim-bookworm AS chef
WORKDIR /app

# ── Stage 1: Planner — generate dependency recipe ──────────────────────────
FROM chef AS planner
COPY . .
RUN cargo chef prepare --recipe-path recipe.json

# ── Stage 2: Builder — compile deps, then source ───────────────────────────
FROM chef AS builder
RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*
COPY --from=planner /app/recipe.json recipe.json
# Compile dependencies only (this layer is cached when recipe.json is unchanged)
RUN cargo chef cook --release --recipe-path recipe.json
# Now copy source and build the binary
COPY . .
RUN cargo build --release --bin rust-api

# ── Stage 3: Lean production runner (non-root) ─────────────────────────────
FROM debian:bookworm-slim AS runner
# libssl3 and ca-certificates are required by sqlx TLS at runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    libssl3 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -r appuser && useradd -r -g appuser appuser
WORKDIR /app

COPY --from=builder /app/target/release/rust-api .
USER appuser

EXPOSE 8001
# Heroku injects PORT at runtime; the binary reads it from the environment.
ENV PORT=8001

CMD ["./rust-api"]
