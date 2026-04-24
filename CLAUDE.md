# CLAUDE.md — normative-stack

## Commands

| Task                   | Command                                                                   |
| ---------------------- | ------------------------------------------------------------------------- |
| Dev server             | `pnpm dev` (or `docker compose --profile dev up -d postgres && pnpm dev`) |
| Start DB only          | `pnpm db-start`                                                           |
| Build                  | `pnpm build`                                                              |
| Type check             | `pnpm tsc`                                                                |
| Lint                   | `pnpm lint`                                                               |
| Format                 | `pnpm format`                                                             |
| Unit tests (run once)  | `pnpm test`                                                               |
| E2E tests              | `pnpm --filter @normative/web test:e2e`                                   |
| Reset DB               | `pnpm --filter @normative/db db-reset`                                    |
| Seed DB                | `pnpm --filter @normative/db db-seed`                                     |
| Run migrations         | `pnpm --filter @normative/db migrate-dev`                                 |
| Prisma Studio          | `pnpm --filter @normative/db prisma-studio`                               |
| Generate Prisma client | `pnpm --filter @normative/db generate`                                    |

## Architecture

### Overview

Turborepo monorepo with a single Next.js app (`apps/web`) and a shared Prisma package (`packages/db`).

```
normative-stack/
  apps/
    web/          ← Next.js app (Pages Router + App Router for AI streaming)
    api/          ← FastAPI Python service (internal AI/background workloads) [optional]
    rust-api/     ← Rust service — Axum + sqlx (high-performance internal workloads) [optional]
  packages/
    db/           ← @normative/db — Prisma schema, migrations, singleton client
  turbo.json
  pnpm-workspace.yaml
  docker-compose.yml
```

**Optional services:** `apps/api/` and `apps/rust-api/` are opt-in modules. Removing either directory automatically disables its CI job and Heroku deploy step — no other config needed.

The Next.js app uses a **hybrid router** strategy:

- **Pages Router** — primary router for all standard pages and API routes
- **App Router** — used only for AI streaming endpoints (see AI Features below)

### API Layer (tRPC)

- Routers live in `apps/web/src/server/routers/`
- Two procedure types:
  - `publicProcedure` — no auth required
  - `protectedProcedure` — requires authenticated Clerk user
- Input validation uses **Zod** schemas defined in `apps/web/src/server/validation/`

### Database (Prisma)

- Schema: `packages/db/prisma/schema.prisma`
- Singleton client: `apps/web/src/server/prisma.ts` — always import from here (re-exports from `@normative/db`)
- pgvector extension enabled for embeddings
- Column-level encryption temporarily removed (Prisma v7 incompatibility) — see [issue #61](https://github.com/normative/normative-stack/issues/61)

### Authentication (Clerk)

- Middleware: `apps/web/src/middleware.ts`
- Publishable key resolution: `~/lib/clerkPublishableKey.ts` — prefers `CLERK_PUBLISHABLE_KEY`, then `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Heroku Docker separates build-time `NEXT_PUBLIC_*` from runtime config vars).
- Auth context is injected into tRPC context — access via `ctx.auth.userId`, `ctx.auth.orgId`, `ctx.auth.orgRole`
- User sync with the local DB is handled by `identityRouter`

### Frontend Conventions

- Import alias: `~/` maps to `apps/web/src/` — use this for all internal imports
- Forms: always use `useZodForm` from `~/components/Form.tsx`
- Layout selection: determined in `_app.tsx` by pathname prefix
- UI components: **MUI v7**
- Custom CSS: **SCSS** (not plain CSS or CSS-in-JS)

### Environment Variables

All env vars are validated with Zod in `apps/web/src/server/env.ts`. When adding a new env var:

1. Add it to `apps/web/src/server/env.ts` first
2. Add it to `apps/web/.env.local.example`

For local dev, copy `apps/web/.env.local.example` to `apps/web/.env` (used by Next.js)
and to root `.env` (used by Prisma CLI and shared tooling).

### AI Features

- Streaming endpoints use the **App Router** and live in `apps/web/src/app/api/demo/`
- Use the Vercel AI SDK: `@ai-sdk/anthropic` or `@ai-sdk/openai`
- Do not use Pages Router API routes for streaming responses

### Testing

- **Unit tests**: Vitest, colocated alongside source files (e.g., `foo.test.ts` next to `foo.ts`)
- **E2E tests**: Playwright, tests in `apps/web/playwright/`, uses `@clerk/testing/playwright` for authenticated flows

### Python API (`apps/api`)

FastAPI service called internally from Next.js server-side code (tRPC procedures, API routes, server actions). Never called from browser code — `INTERNAL_API_KEY` is server-side only.

| Task                    | Command (run from `apps/api/`)                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| Run Python API locally  | `uv run uvicorn app.main:app --reload`                                                           |
| Install deps            | `uv sync --frozen`                                                                               |
| Lint                    | `uv run ruff check .`                                                                            |
| Format                  | `uv run ruff format .`                                                                           |
| Tests                   | `uv run pytest -q`                                                                               |
| Regenerate openapi.json | `uv run python -c "from app.main import export_openapi; print(export_openapi())" > openapi.json` |

**Key conventions:**

- Package manager: `uv` (not pip). Lock file is committed (`uv.lock`).
- Linter/formatter: Ruff (replaces flake8 + isort + black).
- Python does NOT run migrations — Prisma owns the schema. SQLAlchemy connects in reflect-only mode.
- All error responses use `ErrorResponse` schema (`app/errors.py`): `{code, message, request_id, retryable}`.
- Auth: `require_internal_key` dependency on all non-health routers. Health routes are public.
- The generated TypeScript client (`apps/web/src/lib/api-client/`) is server-only (has `import 'server-only'`). Use it from tRPC procedures or API routes, never from React components.
- When adding a new Python env var: add it to `app/config.py` (pydantic-settings) and `apps/web/.env.local.example`.

### Rust API (`apps/rust-api`)

**Optional module** — removing this directory disables Rust CI/deploy automatically.

High-performance Rust service (Wave 6) built with Axum, sqlx, and tokio. Called internally from Next.js server-side code (same pattern as the Python API). Runs on port 8001.

| Task                 | Command (run from `apps/rust-api/`)                         |
| -------------------- | ----------------------------------------------------------- |
| Run locally          | `cargo run`                                                 |
| Run with live reload | `cargo watch -x run` (install: `cargo install cargo-watch`) |
| Tests                | `cargo test`                                                |
| Format               | `cargo fmt`                                                 |
| Format check         | `cargo fmt --check`                                         |
| Lint                 | `cargo clippy --all-targets --all-features -- -D warnings`  |
| Docker (dev)         | `docker compose --profile rust up -d rust-api`              |

**Key conventions:**

- Auth: `InternalApiKey` extractor on all non-health handlers. Add `_auth: InternalApiKey` as a parameter to protect a route.
- All error responses use `ErrorResponse` schema (`src/errors.rs`): `{code, message, request_id, retryable}`.
- Config: `src/config.rs` reads from environment. Add new vars there and to `.env.example`.
- Database: use `Extension(pool): Extension<PgPool>` in handlers. Rust does not run migrations — Prisma owns the schema.
- Logging: `tracing::info!()`, `tracing::error!()` etc. Request ID is bound to spans automatically.
- `Cargo.lock` is committed (this is a binary application, not a library).
- When adding a new Rust env var: add it to `src/config.rs` and `apps/rust-api/.env.example`.

### Docker / Deployment

- `docker-compose.yml` — local Postgres via `docker compose --profile dev up -d postgres`
- `Dockerfile` — multi-stage Next.js standalone build for production
- `heroku.yml` — Docker-based Heroku deploy (stack: container); `build.config` passes `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (and `SENTRY_AUTH_TOKEN`) as build args. Set `CLERK_PUBLISHABLE_KEY` to the same publishable key via `heroku config:set` for runtime — it is not listed under `build.config`.
- Production migrations run as a Heroku release phase command via `heroku.yml`
