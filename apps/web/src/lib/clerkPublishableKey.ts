/**
 * Resolved Clerk publishable key for middleware and `ClerkProvider`.
 *
 * Prefer `CLERK_PUBLISHABLE_KEY` at runtime: on Heroku Docker, `NEXT_PUBLIC_*` must be
 * passed into the image at build time (`heroku.yml` → Docker `ARG`), while runtime-only
 * vars from `heroku config:set` are available when the dyno starts — see Heroku Dev Center
 * “Building Docker Images with heroku.yml” (runtime vs build-time config vars).
 *
 * Falls back to `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` for local dev or single-var setups.
 */
export function getClerkPublishableKey(): string | undefined {
  return (
    process.env.CLERK_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  );
}
