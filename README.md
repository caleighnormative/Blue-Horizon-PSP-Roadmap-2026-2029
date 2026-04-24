## Using this template to create a new project

After creating a new project from this template, you should complete the following. Depending on the project steps may vary, including which accounts third party services fall under.

- Setup hosting with continuous deployment and applicable environment variables.
  - Example app uses [Heroku pipeline](https://dashboard.heroku.com/pipelines/0b6a2c01-80ec-4622-bccb-ef26c760115c).
- Setup applicable databases and update `.env.local.example`.
  - Edit `start-database.sh` with a new container and database name. Reflect these changes in `.env.local.example`
  - Example app uses a local Docker Postgres for development. Update `DATABASE_URL` and `DIRECT_URL` in `.env.local.example` to match your database setup. In some Prisma setups you can omit `DIRECT_URL`, but this app's `src/server/env.ts` requires it — set it equal to `DATABASE_URL` for local Docker.
  - Field-level encryption was previously provided by `prisma-field-encryption` but was removed due to incompatibility with Prisma v7 (DMMF API changes). It is expected to be re-added once [prisma-field-encryption v1.6.1](https://github.com/47ng/prisma-field-encryption/issues/143) ships stable. In the meantime, if your project requires column-level encryption, implement it at the router layer using Node.js's built-in `crypto` module (AES-256-GCM).
- Setup [SonarCloud](https://sonarcloud.io/) for code quality analysis.
  - Default project settings will work. Delete `.sonarcloud.properties` if you are not using SonarCloud.
- Setup [Sentry](https://sentry.io/) for error monitoring.
  - Add `SENTRY_DSN` to your 1Password vault and `.env.local.example`.
  - Remove Sentry demo page (sentry-example-page) and api route (sentry-example-api) on production app, after verifying it is working as expected.
- Setup [Clerk](https://clerk.com/) for authentication.
  - Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_PUBLISHABLE_KEY` (same publishable key value), and `CLERK_SECRET_KEY` to your 1Password vault. For Heroku Docker, `NEXT_PUBLIC_*` is supplied at image build time via `heroku.yml` `build.config`; `CLERK_PUBLISHABLE_KEY` is runtime-only so middleware and the App Router always read a valid key from the dyno environment.
  - If you are using authenticated E2E tests, create a test user and add `E2E_CLERK_TEST_USER_USERNAME` and `E2E_CLERK_TEST_USER_PASSWORD` to your 1Password vault.
- Store all secret values in your team's 1Password vault. Keep `.env.local.example` updated with placeholder values only.
- Optional setup:
  - If supporting analytics, create a Google Analytics account and add `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID` to your 1Password vault.
  - If supporting s3 file uploads, setup an S3 bucket and add the appropriate environment variables to your 1Password vault.
  - To run AI features in the demo (impact assessment, summaries, quiz, PDF chat, RAG chat), create an Anthropic API key and add `ANTHROPIC_API_KEY` to your 1Password vault. Optionally, add `OPENAI_API_KEY` to enable document chunk embeddings for richer vector search context in RAG chat.
  - If using notifications via Courier, create a [Courier account](https://courier.com/), copy the production [API Key](https://app.courier.com/settings/api-keys) and add `COURIER_AUTH_TOKEN` to your 1Password vault.
    - If using Inbox from Courier, [setup the Courier integration](https://app.courier.com/integrations/catalog/courier), with JWT authentication enabled. Set `NEXT_PUBLIC_COURIER_INBOX_ENABLED` to `true` in `.env.local.example`.
    - If you plan to send external notifications (email, sms), you'll also need to integrate with the appropriate providers.
  - If using redis caching, redis rate limiting or async background jobs, create an [Upstash account](https://upstash.com/), then:
    - To run redis caching and/or rate limiting, create a Redis database. Add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to your 1Password vault.
    - To run async/background jobs, go to [https://console.upstash.com/workflow](https://console.upstash.com/workflow) and copy `QSTASH_TOKEN`, `QSTASH_NEXT_SIGNING_KEY`, and `QSTASH_CURRENT_SIGNING_KEY` to your 1Password vault.
    - Consider integration with an automated security tool like [Aikido](https://aikido.dev/) for automated code and surface scanning.

Be sure to update `src/server/env.ts` to align with your project. If you are using a service that is currently optional, it should be made required. If you're not using a service at all, remove it.

## Features

- 🧙‍♂️ E2E typesafety with [tRPC](https://trpc.io)
- ⚡ Full-stack React with Next.js (Pages router)
- ⚡ Database (Postgres by default) with Prisma
- 🔒 Database encryption at rest (column-level encryption temporarily removed — see [#61](https://github.com/normative/normative-stack/issues/61))
- ⚙️ VSCode extensions
- 🎨 ESLint + Prettier
- 🎨 MUI with multiple customization options
- 💚 CI setup using GitHub Actions:
  - ✅ E2E testing with [Playwright](https://playwright.dev/)
  - ✅ Linting
- ✅ Validates your env vars on build and start
- 📂 S3 File upload, download, delete, etc
- 📈 Optional analytics with [Google Analytics](https://analytics.google.com/)
- 📧 Optional notifications via [Courier](https://courier.com/)
- 🔒 Optional rate limiting with [Upstash Redis](https://upstash.com/docs/redis/sdks/ratelimit-ts/overview)
- 🏢 Optional caching with [Upstash Redis](https://upstash.com/docs/redis/overall/getstarted)
- ☁️ Optional async/background jobs with [Upstash Workflow](https://upstash.com/docs/workflows/overview)

### Requirements

**Core (required for Next.js app):**

- Node >= 20.0.0
- [Docker](https://www.docker.com/) — runs the local Postgres container
- [PNPM](https://pnpm.io/) — monorepo package manager

**Optional — Python API (`apps/api/`):**

- Python 3.12+ and [uv](https://docs.astral.sh/uv/) — fast Python package manager

**Optional — Rust API (`apps/rust-api/`):**

- [Rust](https://rustup.rs/) — via `rustup` (includes `cargo`)

These optional services are fully independent — removing either directory from the repo automatically disables its CI job and Heroku deploy step.

### Optional: Python API setup

If you are working on the `apps/api/` service, install `uv` (replaces pip + virtualenv):

```bash
# macOS / Linux
curl -LsSf https://astral.sh/uv/install.sh | sh
```

```bash
# Or via Homebrew
brew install uv
```

Verify:

```bash
uv --version
```

Then set up environment and install dependencies from `apps/api/`:

```bash
cd apps/api
cp .env.example .env          # copy env template
# Edit .env: set DATABASE_URL (same value as apps/web/.env) and INTERNAL_API_KEY
uv sync --frozen               # install dependencies
uv run uvicorn app.main:app --reload  # runs on http://localhost:8000
```

Also set these in your root `.env` so the Next.js app can reach the service:

```dotenv
PYTHON_API_URL=http://localhost:8000
INTERNAL_API_KEY=dev-secret-change-me   # must match apps/api/.env
```

### Optional: Rust API setup

If you are working on the `apps/rust-api/` service, install Rust:

```bash
# Single-line command (safest to copy/paste from AI chat)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Then load Cargo into your shell and verify:

```bash
source "$HOME/.cargo/env"
rustc --version
cargo --version
```

Then set up environment and start the API from `apps/rust-api/`:

```bash
cd apps/rust-api
cp .env.example .env          # copy env template
# Edit .env: set DATABASE_URL (same value as apps/web/.env) and INTERNAL_API_KEY
cargo run                      # runs on http://localhost:8001
```

Also set these in your root `.env` so the Next.js app can reach the service:

```dotenv
RUST_API_URL=http://localhost:8001
INTERNAL_API_KEY=dev-secret-change-me   # must match apps/rust-api/.env
```

> **AI-assisted setup tip:** if a command is split across multiple lines, make sure the URL stays on the same command (or use the line continuation `\`) to avoid `curl: (2) no URL specified`.

## Development

### Quick start

```bash
# 1. Set up your environment — DATABASE_URL and DIRECT_URL are pre-filled for local use.
#    Fill in the remaining values from 1Password → Normative Stack → "normative-stack env local".
cp .env.local.example .env

# 2. Install dependencies
pnpm install

# 3. Start the local Postgres container (requires Docker)
#    Creates a new container on first run; restarts the existing one after that.
pnpm db-start

# 4. Run migrations + seed + start the dev server → http://localhost:3000
#    Note: pnpm dx will fail if required env vars in src/server/env.ts don't validate.
#    Ensure all non-optional vars are filled in before running.
pnpm dx
```

This starts the Next.js app only. To also run the Python API or Rust API alongside it, see [Running all services locally](#running-all-services-locally).

**Optional** — if you're working on Upstash Workflow (background jobs), start a local [ngrok](https://ngrok.com/docs/getting-started/) tunnel first:

```bash
pnpm tunnel-start
```

### Environment setup

Environment variables come from `.env` which is in `.gitignore`. Actual secret values are stored in the **Normative Stack** account in [1Password](https://1password.com/) under the Secure Note **"normative-stack env local"** — request access from a team member if you don't have it.

`.env.local.example` documents which variables are needed and serves as a starting template with placeholder values. Copy it to `.env`, then fill in the values from that Secure Note.

```bash
cp .env.local.example .env
# Then open 1Password → Normative Stack → "normative-stack env local" and fill in the values
```

### Managing environment variables

When adding a new environment variable:

- Update `src/server/env.ts` to add it to the `envSchema`. This will ensure the variable is validated.
- Update `.env.local.example` to include the new variable with a placeholder value.
- Add the real value to the **"normative-stack env local"** Secure Note in 1Password, and update your local `.env`.
- Add the variable to the Heroku pipeline and any other environments.

### Commands

**Next.js app (run from repo root):**

```bash
pnpm build        # runs `prisma generate` + `prisma migrate` + `next build`
pnpm db-reset     # resets local db
pnpm db-start     # start local postgres db via docker
pnpm dx           # runs migrations + seeds + starts next.js
pnpm dev          # starts next.js
pnpm test-dev     # runs e2e tests on dev
pnpm test-start   # runs e2e + unit tests
pnpm test-unit    # runs & watches Vitest unit tests
pnpm test-unit:ci # runs & exits normal Vitest unit tests
pnpm test-e2e     # runs e2e tests
pnpm lint         # runs eslint
pnpm lint:fix     # runs eslint with --fix
pnpm format       # runs prettier
```

**Python API (run from `apps/api/`):**

```bash
uv run uvicorn app.main:app --reload  # start dev server → http://localhost:8000
uv sync --frozen                      # install / sync dependencies
uv run pytest -q                      # run tests
uv run ruff check .                   # lint
uv run ruff format .                  # format
```

**Rust API (run from `apps/rust-api/`):**

```bash
cargo run                                        # start dev server → http://localhost:8001
cargo test                                       # run tests
cargo fmt                                        # format
cargo clippy --all-targets --all-features -- -D warnings  # lint
```

### Running all services locally

The three service layers can run simultaneously. Open three terminal tabs:

**Tab 1 — Next.js (always required)**

```bash
pnpm db-start  # start Postgres (once)
pnpm dx        # migrations + seed + dev server → http://localhost:3000
```

**Tab 2 — Python API (optional)**

```bash
cd apps/api
uv run uvicorn app.main:app --reload  # → http://localhost:8000
```

**Tab 3 — Rust API (optional)**

```bash
cd apps/rust-api
DATABASE_URL=postgresql://normative:localdev1234@localhost:5432/normative-stack \
INTERNAL_API_KEY=dev-secret cargo run  # → http://localhost:8001
```

Your root `.env` should have these set for the Next.js app to connect to the services:

```dotenv
PYTHON_API_URL=http://localhost:8000
RUST_API_URL=http://localhost:8001
INTERNAL_API_KEY=dev-secret
```

**Alternatively, use Docker Compose** to run all services (Rust requires an initial `cargo build` which takes a few minutes):

```bash
docker compose --profile dev --profile rust up -d
pnpm dx  # Next.js still runs outside Docker for hot reload
```

### Deploying service APIs

The Python API and Rust API each run as a **separate Heroku app** (not a process type on the main app — only the `web` process type gets HTTP routing from Heroku's router).

#### Setup (one time per environment)

1. **Create the Heroku apps** — in the Heroku dashboard, create two new standalone apps:
   - `normative-stack-api` (Python)
   - `normative-stack-rust` (Rust)

2. **Set container stack** — each app needs the container stack so it can run Docker images. This is handled automatically by the CI pipeline on first deploy. To do it manually via the Heroku CLI: `heroku stack:set container -a normative-stack-api`.

3. **Share the database** — go to each new app's "Config Vars" page and add `DATABASE_URL` with the same value from your main app (copy from the main app's config vars, not the Postgres add-on attachment).

4. **Add required config vars** for each service app:

   | Variable           | Python API | Rust API | Notes                            |
   | ------------------ | ---------- | -------- | -------------------------------- |
   | `DATABASE_URL`     | ✓          | ✓        | Copy from main app's config vars |
   | `INTERNAL_API_KEY` | ✓          | ✓        | Same value across all apps       |
   | `SENTRY_DSN`       | optional   | optional | Leave unset to disable Sentry    |

   > **Production mode is automatic:** Heroku sets `NODE_ENV=production` on every dyno. Both services read `NODE_ENV` (Rust reads `ENV` first, then falls back to `NODE_ENV`) so no extra config var is needed. Production mode enables JSON logging, enforces the auth key readiness gate, and lowers the Sentry trace rate to 20%.

5. **Add GitHub Secrets** — so CI can push Docker images and deploy:

   | Secret                 | Value                                            |
   | ---------------------- | ------------------------------------------------ |
   | `HEROKU_API_APP_NAME`  | `normative-stack-api`                            |
   | `HEROKU_RUST_APP_NAME` | `normative-stack-rust`                           |
   | `HEROKU_API_KEY`       | Your Heroku API key (Account Settings → API Key) |

6. **Connect the main app** — add these config vars to your main Heroku app so Next.js can reach the services:

   ```
   PYTHON_API_URL=https://normative-stack-api.herokuapp.com
   RUST_API_URL=https://normative-stack-rust.herokuapp.com
   INTERNAL_API_KEY=<same value set on service apps>
   ```

Once set up, pushes to `main` will build and deploy all three apps automatically.

> **Don't need Python or Rust?** Just delete the `apps/api/` or `apps/rust-api/` directory from your fork. CI uses file-presence checks (`apps/api/pyproject.toml`, `apps/rust-api/Cargo.toml`) to detect which services exist — removing a directory automatically disables its CI job and Heroku deploy step with no other config changes needed.

---

## AI-assisted development

This template is designed to work well with AI coding assistants (Claude Code, Cursor, GitHub Copilot, etc.).

### CLAUDE.md

The `CLAUDE.md` file at the repo root is automatically loaded by Claude Code and contains:

- All commands for each service layer (Next.js, Python, Rust)
- Architecture conventions (tRPC patterns, auth patterns, error schema)
- Where to find things (env vars → `src/server/env.ts`, routers → `src/server/routers/`, etc.)

**When using an AI assistant for the first time in this repo**, point it to `CLAUDE.md` first:

> "Read CLAUDE.md and then help me with..."

### Tips for productive AI-assisted sessions

- **Ask about conventions before writing new code.** The stack has specific patterns (e.g., always use `useZodForm`, always add new env vars to `env.ts` first). AI that reads `CLAUDE.md` will follow them automatically.
- **Paste error output directly.** Type errors, `cargo clippy` warnings, and `uv run pytest` failures copy cleanly into chat — the AI can usually fix them in one round.
- **Keep service context separate.** When working on the Rust API, `cd apps/rust-api` first so the AI sees the right working directory. Same for Python (`apps/api/`).
- **Multi-line shell commands.** When copying commands with line continuations (`\`) from AI responses into a terminal, keep them on one logical line or paste the whole block at once. Splitting the URL from `curl` onto a separate line causes `curl: (2) no URL specified`.
- **Opt-in services.** If you don't need the Python or Rust API for your fork, just delete the relevant `apps/` directory. CI and deploy gates use `hashFiles()` checks so nothing breaks.
- **Wave-based delivery.** This template follows a layered build order: Next.js baseline → Python API → Rust API. When scaffolding a new feature that spans multiple layers, build and test one layer at a time before moving to the next.

---

## Database

### Database Migrations

The example project uses Prisma for database migrations and comes with baseline migrations.

See [Prisma Migrations](https://www.prisma.io/docs/orm/prisma-migrate/getting-started).

An example workflow for making schema changes:

- Make your changes to the prisma schema in `prisma/schema.prisma`.
- Create a new migration with `pnpm prisma migrate dev --name "migration-name"`.

These migrations will automatically run on deployment, so you'll need to be strategic about what you commit to the repo. For example if you are dropping a column, you would start by making it optional and drop it in a later migration (after code is pushed to production, most likely).

### Database Encryption

Your database provider should already support encryption at rest. If you require encryption at the column level for sensitive or PII data, this was previously provided by [`prisma-field-encryption`](https://github.com/47ng/prisma-field-encryption).

**Current status:** Column-level encryption was removed in the Prisma v7 migration because `prisma-field-encryption` relies on the DMMF API, which was removed from the Prisma v7 generated client. A fix is in progress ([47ng/prisma-field-encryption#143](https://github.com/47ng/prisma-field-encryption/issues/143)) and the library is expected to be re-added once v1.6.1 ships stable. Track progress in [issue #61](https://github.com/normative/normative-stack/issues/61).

**In the meantime**, if your project requires column-level encryption today, implement it at the router layer using Node.js's built-in `crypto` module with AES-256-GCM — no external dependencies required. Encrypt before writing to Prisma, decrypt after reading.

Always confirm that your data is being encrypted and decrypted correctly by inspecting the database directly.

Note that field-level encryption is not compatible with raw queries (such as vector searches) — those require a separate approach regardless of implementation.

## Testing

### Continuous Integration

- Uses [GitHub Actions](.github/workflows/main.yml) for CI. Runs on push and pull request on `main`.

### Static Analysis

- Uses [ESLint](https://eslint.org/) (`.eslintrc`) for linting.
- Uses [Prettier](https://prettier.io/) (`prettier.config.js`) for code formatting
- Uses [Husky](https://typicode.github.io/husky/) (`.husky/pre-commit`) & [Lint-staged](https://github.com/lint-staged/lint-staged) (`.lintstagedrc`) to run commands on commit.
  - On commit, it will run:
    - TypeScript compile on entire project.
    - Unit tests on entire project.
    - ESLint on changed files.
    - Prettier on changed files.
- Uses [SonarCloud](https://sonarcloud.io/) for code quality analysis. Each pull request will be analyzed for code smells, bugs and security vulnerabilities.

### Unit Testing

- Uses [Vitest](https://vitest.dev/) (`vitest.config.mts`) for unit testing.
- Tests should be placed in `__tests__` and use `.test.{ts,js,tsx,jsx}` extension.

### E2E Testing

- Uses [Playwright](https://playwright.dev/) (`playwright.config.ts`) for e2e testing.
  - Clerk setup is configured in `playwright/clerk.setup.ts`.
- Tests should be placed in `playwright/tests` and use `.test.{ts,js,tsx,jsx}` extension.

## Monitoring

### Error Monitoring

- Uses [Sentry](https://sentry.io/) for error monitoring.

### Health Check

- tRPC includes a health check endpoint, `src/server/routers/healthcheck.ts`.
- Run `GET /api/trpc/healthcheck.readiness` to check if the app is healthy.
  - This should be run at intervals with a service monitoring service, such as [checkly](https://checklyhq.com/)
- The default health check includes a database check.
  - If you have critical third party services, you may want to add additional health checks.

## Authentication

Uses [Clerk](https://clerk.com/) for authentication, integrated using [Integrate Clerk into your Next.js Pages Router app with tRPC](https://clerk.com/docs/references/nextjs/trpc) documentation.

Be sure to protect both the frontend and backend equally. Currently, this is done via:

- Frontend routes are protected by Clerk middleware, `src/middleware.ts`. You can also use the [Protect](https://clerk.com/docs/components/protect) component or [useAuth](https://clerk.com/docs/organizations/verify-user-permissions) hook for more granular control.
- Backend procedures are protected by `protectedProcedure` helper, `src/server/trpc.ts`. With procedures (ex: `src/server/routers/post.ts`) controlling their own fine grain permissions.

See [https://clerk.com/docs/organizations/verify-user-permissions](https://clerk.com/docs/organizations/verify-user-permissions) for more information on verifying user permissions.

### Limitations

- User's are synced to the database using `UserSync` component, which is included in `DefaultLayout` (and `DemoLayout`). This allows for joining users to their data.
  - Some projects may prefer realtime syncing with Clerk. This would require using [Clerk's webhooks](https://clerk.com/docs/integrations/webhooks/overview) which is significantly more complex.
  - Organization syncing is not set, but could be done in a similar manner or by querying [Clerk's API](https://clerk.com/docs/reference/backend-api/tag/Organization-Memberships#operation/ListOrganizationMemberships) as needed.
- tRPC does not support file uploads, so we use S3 for that.
- Some security considerations are in place, but for production apps with sensitive data, we recommend taking things a step further.
  - Consider integration with an automated security tool like [Aikido](https://aikido.dev/) for automated code and surface scanning.
  - Configure CSP headers, they have been left open for now for ease of development. Such as to [require nounce](https://nextjs.org/docs/pages/building-your-application/configuring/content-security-policy) (this requires dynamic pages, not done here as we use static pages)
  - Configure row level security for database tables.

## UI Components and Styling

- Uses [MUI](https://mui.com/) for UI components.
  - Theme is customized via `theme.ts`.
  - Custom font is loaded in `Fonts` component via [next/font](https://nextjs.org/docs/app/building-your-application/optimizing/fonts#google-fonts).
  - Preference is to use [sx](https://mui.com/system/getting-started/the-sx-prop/) prop for styling.
- Includes [SASS](https://sass-lang.com/) for modular styling outside of MUI.

## Layouts

- Layouts are found in `src/components/layouts`. Layouts are configured in `src/pages/_app.tsx`.
- Layouts can be set by folder, see example in `src/pages/_app.tsx`, where the demo route have their own Layout without having to set it on each page.
- Layouts can be set per page [by adding a `getLayout` function to the page](https://nextjs.org/docs/pages/building-your-application/routing/pages-and-layouts#with-typescript).

## Forms

Uses [react-hook-form](https://react-hook-form.com/) and [zod](https://zod.dev/) for validation.

- Integrates with [zod](https://zod.dev/) for validation, which can be shared with tRPC procedures.
  - When possible, validation schemas should be shared with tRPC procedures, with schemas abstracted into `~/server/validation/{router}.ts` when needed.
  - A Form component and hook is included in `~/components/Form.tsx` that combines `react-hook-form` and `zod`. `useZodForm` and `Form` should be used together in place of `useForm` and `<form>`.
- Uses [react-hook-form-mui](https://github.com/jannikwempe/react-hook-form-mui) for integrating MUI with react-hook-form. This ensures form state and error feedback is provided to MUI form components.
  - If additional form components are needed, see [react-hook-form documentation](https://react-hook-form.com/docs/api/usecontroller). Multiple methods (Controller, useController, register) are available to make this work.
- Uses [next-navigation-guard](https://github.com/juanmtorrijos/next-navigation-guard) to prevent unsaved changes from being lost when navigating away from a page.

## Backend Caching

Backend caching is optional and can be enabled by setting the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` environment variables.

This can be used for caching database queries, and other heavy backend logic. Plus it can power many other types of uses cases, such as realtime user experiences.

Redis client (or to add additional configuration options) is found in `src/server/lib/upstash.ts`.

Documentation for Upstash Redis is found [here](https://upstash.com/docs/redis/overall/getstarted).

## Rate Limiting

Rate limiting is optional and can be enabled by setting the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` environment variables.

Configuration (or to add additional configuration options) is found in `src/server/lib/upstash.ts`.

Documentation for Upstash rate limiting is found [here](https://upstash.com/docs/rate-limits/overview).

## Async/Background Jobs

Uses [Upstash Workflow](https://upstash.com/docs/workflows/overview) to run async/background jobs.

To run Workflow locally, you will need to create a [ngrok tunnel](https://ngrok.com/docs/getting-started/). Creating an account and setting the authtoken is all that is required.

Running `pnpm tunnel-start` will start a ngrok tunnel in the background and update the `UPSTASH_WORKFLOW_URL` environment variable automatically. `UPSTASH_WORKFLOW_URL` does not get set in production.

You can see workflow logs in the [Upstash console](https://console.upstash.com/qstash?tab=workflow).

It's critical to protect each workflow endpoint. In example provided, this is done with Clerk authentication but could be done with [other methods](https://upstash.com/docs/workflow/howto/security).

### Scheduled Jobs

Scheduled runs can be created programatically or configured within the [Upstash console](https://console.upstash.com/qstash?tab=workflow). See [Upstash Scheduled Jobs](https://upstash.com/docs/workflow/howto/schedule) for more information.

A few caveats:

- Scheduled workflows cannot be protected by user auth, so you will need to use a secret.
- If calling a workflow from Qstash schedules, use `Content-Type: text/plain` in headers, or you may encounter issues within pages router.

## S3 File Uploads

Uses pre-signed URLs to allow the user to upload files directly to S3.

Setting `AWS_BUCKET_ENV_NAME` organizes files by environment.

## Notifications

Uses [Courier](https://courier.com/) for notifications. Courier is a powerful notification platform that allows for a wide range of notification types and channels. Notifications can be sent directly in code or can be collaborated on in the [Courier dashboard](https://app.courier.com/).

Courier was chosen because it's easy to setup and the pricing model scales well. It has some tradeoffs (like poor documentation) and can be easily replaced with another notification service if desired.

[Authentication](https://www.courier.com/docs/platform/inbox/authentication#json-web-tokens-authentication) has been setup for the Courier Inbox. This must be a backend call, so the JWT token is generated via the `getAuthToken` procedure, `src/server/routers/notification.ts`.

## Analytics

Uses [Google Analytics 4](https://analytics.google.com/) for analytics.

This is embeded using [Next.js Third-Parties](https://nextjs.org/docs/pages/building-your-application/optimizing/third-party-libraries#google-analytics), and can be swapped out for Google Tag Manager or another provider.

- Analytics are abstracted to `src/lib/analytics.ts` and loaded using `AnalyticsLoader` in `src/pages/_app.tsx`.
- Events are sent using `sendAnalyticsEvent` in `src/lib/analytics.ts`.
- Confirm your analytics are working by using a [debugger](https://chromewebstore.google.com/detail/debugger-for-google-analy/nomnoimacbncclfbnfaingniikblfbji).
- Be sure to use a separate data stream for production and development. In Google Analytics 4 this would done by having two properties (prod and non-prod).

## Demo Project

Most demo pages, features and components are nested in demo folders so they can be easily removed or used for reference.

### Authentication Demo

The demo uses orgs to demonstrate role based authorization. Only users with an org can post.

The demo app is configured with some paid Clerk features such as verified domains and automatic invites.

### Sentry Demo

Go to `/sentry-example-page` to see an unhandled error demo. Find this at [src/pages/sentry-example-page.tsx](src/pages/sentry-example-page.tsx).

### Anthropic / AI Demo

Most AI features require `ANTHROPIC_API_KEY` to be set. Vector search (RAG chat) works without `OPENAI_API_KEY` but will have no document context — set `OPENAI_API_KEY` to enable chunk embeddings via pgvector.

Impact assessment feature is available in posts. It demonstrates a call to Anthropic claude-haiku via a tRPC procedure utilizing [AI SDK](https://sdk.vercel.ai/docs/introduction), `src/server/routers/demo/post.ts`.

Summary feature is available in posts and documents. It demonstrates a streaming call to Anthropic claude-haiku utilizing [AI SDK](https://sdk.vercel.ai/docs/introduction), `src/app/api/demo/summary/posts/route.ts` and `src/app/api/demo/summary/documents/route.ts`.

Chat with your personal documents while in "Personal account" mode. When documents are uploaded, they are chunked and OpenAI embeddings are created (see `src/server/routers/demo/document.ts`). It demonstrates similarity search with pgvector and a streaming call to Anthropic claude-haiku utilizing [AI SDK](https://sdk.vercel.ai/docs/introduction), `src/app/api/demo/chat/vector-documents/route.ts`.

### Anthropic PDF Chat Demo

Chat with a specific document (PDF read from S3) using Claude Sonnet via a streaming API call utilizing [AI SDK](https://sdk.vercel.ai/docs/introduction), `src/app/api/demo/chat/documents/route.ts`. Requires `ANTHROPIC_API_KEY`.

### Backend Caching Demo (Upstash Redis)

Included in post router demo, `src/server/routers/demo/post.ts`, which cases posts when called by ID. Only runs if environment variables are set.

### Rate Limiting Demo (Upstash Redis)

Included in the Anthropic call procedure, `src/server/routers/demo/post.ts`. Only runs if environment variables are set.

### S3 File Uploads Demo

Included in the Documents demo, `src/pages/demo/documents`.

### Async/Background Job Demo (Upstash Workflow)

1. A demo of a background job is triggered in the Documents demo, `src/pages/demo/documents`. The demo workflow is triggered after uploading a document.

The workflow handler is found in `src/pages/api/workflow/demo/documents/process.ts`.

2. A demo of a scheduled job is a part of the Documents demo, `src/pages/demo/documents`. A "cleanup" workflow can be scheduled to run periodically to clean up any unprocessed documents. For the demo this was done with [Qstash schedules](https://console.upstash.com/qstash?tab=schedules).

The workflow handler is found in `src/pages/api/workflow/demo/documents/cleanup.ts`.

### Notifications Demo (Courier)

The notification demo uses the Courier Inbox to send notifications to the user as this limits the amount of configuration needed to get started. This functionality can be found in the demo header (Bell icon).

An example of notifications being used to perform client side actions can be found in the demo provider, `src/components/demo/NotificationProvider.tsx`. When a document notification is received, the cache for the document invalidated.

The demo notification is triggered after uploading a document, within the background job demo. See `src/pages/api/workflow/demo/documents/process.ts`.

### Field Level Encryption Demo

Column-level encryption for `Document.content` was previously part of this demo via `prisma-field-encryption`. It has been temporarily removed due to Prisma v7 incompatibility. See [issue #61](https://github.com/normative/normative-stack/issues/61) for re-introduction plans.

### Deployment of Demo

See [Heroku pipeline](https://dashboard.heroku.com/pipelines/0b6a2c01-80ec-4622-bccb-ef26c760115c).

## Appendix

### Setup S3 Bucket

Note these instructions may be outdated as AWS changes frequently.

- Create a bucket in AWS S3.
  - In S3, "Create bucket"
  - Use appropriate region and bucket name.
  - Keep "Block all public access" enabled.
  - Enable versioning, if desired (Note, this will incur costs, as well as retain deleted files).
- Create policy in AWS IAM.
  - In IAM, "Create policy"
  - Use JSON editor.
  - Add the following policy (with correct bucket name):
    ```json
    {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Effect": "Allow",
          "Action": [
            "s3:PutObject",
            "s3:GetObject",
            "s3:DeleteObject",
            "s3:HeadObject"
          ],
          "Resource": ["arn:aws:s3:::YOUR_BUCKET_NAME/*"]
        }
      ]
    }
    ```
- Create a user and assign policy in AWS IAM.
  - In IAM, "Users" tab, "Create user"
  - Give it a clear name, associated with the bucket.
  - "Attach policies directly" and select the policy created above.
- Create access key in AWS IAM.
  - In IAM, "Users" tab, click on the user created above.
  - "Security credentials" tab, "Create access key".
  - Choose "Application running outside AWS".
  - Save or download CSV.
- Setup CORS in AWS S3 bucket.
  - In S3, open your bucket, "Permissions" tab, edit "CORS".
  - Add the following, adjusting the allowed origins to match your deployment(s):
    ```json
    [
      {
        "AllowedHeaders": ["*"],
        "AllowedMethods": ["PUT", "GET", "POST"],
        "AllowedOrigins": [
          "http://localhost:3000",
          "https://*.herokuapp.com",
          "https://*.normative.com"
        ],
        "ExposeHeaders": ["ETag"],
        "MaxAgeSeconds": 3000
      }
    ]
    ```
- Update environment variables.
  - `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_BUCKET_NAME`
