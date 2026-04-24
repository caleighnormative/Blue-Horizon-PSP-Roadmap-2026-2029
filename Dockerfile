# syntax=docker/dockerfile:1

# ── Stage 1: Prune monorepo to minimal subset ──────────────────────────────
FROM node:24-alpine AS pruner
RUN corepack enable
WORKDIR /app
RUN npm install -g turbo@^2.5.0
COPY . .
RUN turbo prune @normative/web --docker

# ── Stage 2: Install dependencies + build ──────────────────────────────────
FROM node:24-alpine AS builder
RUN corepack enable
WORKDIR /app

# Install dependencies from pruned lockfile.
# --ignore-scripts skips the root postinstall ("turbo run generate") which
# needs turbo.json — only available after copying out/full/ below.
# Generate is run explicitly after the full source copy.
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile --ignore-scripts

# Copy pruned full source
COPY --from=pruner /app/out/full/ .

# Generate Prisma client
# Prisma needs a datasource URL to be present even for `generate`, but this is
# a build-time concern only. Runtime secrets (Heroku config vars) are injected
# when the container starts.
RUN DATABASE_URL="postgresql://postgres@localhost:5432/postgres" \
    DIRECT_URL="postgresql://postgres@localhost:5432/postgres" \
    pnpm --filter @normative/db run generate

# pnpm stores the generated Prisma client in a hashed path under .pnpm/.
# Copy .prisma to a predictable location so the runner stage can reference it.
RUN find /app/node_modules/.pnpm -maxdepth 6 -type d -name ".prisma" \
      | head -1 \
      | xargs -I{} cp -r {} /app/node_modules/.prisma

# SENTRY_AUTH_TOKEN is needed at build time for source map uploads
ARG SENTRY_AUTH_TOKEN

# `NEXT_PUBLIC_*` is inlined at `next build` for any client code that references it.
# Runtime middleware and `ClerkProvider` use `CLERK_PUBLISHABLE_KEY` (or fallback) from
# the container env — set on Heroku via `heroku config:set`, not baked in here.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY

# Build Next.js app.
# SKIP_ENV_VALIDATION=1 bypasses the Zod env check in env.ts — runtime secrets
# (DATABASE_URL, CLERK_SECRET_KEY, etc.) are not available at image build time
# and should not be baked in. They are injected by Heroku at runtime.
RUN SKIP_ENV_VALIDATION=1 pnpm --filter @normative/web run build

# ── Stage 3: Production runner ──────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# NOTE: After first build, inspect apps/web/.next/standalone/ to confirm
# the exact paths, then update the COPY and CMD below accordingly.
# Typical monorepo standalone output structure:
#   apps/web/.next/standalone/          ← server.js lives here or in apps/web/
#   apps/web/.next/static/
#   apps/web/public/

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

# Standalone file-tracing doesn't always include the generated Prisma client
# (query engine binaries). Copy it explicitly so @prisma/client resolves at runtime.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Adjust this path after inspecting the standalone output
CMD ["node", "apps/web/server.js"]
