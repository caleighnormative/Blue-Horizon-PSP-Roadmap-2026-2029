/**
 * This file is included in `/next.config.ts` which ensures the app isn't built with invalid env vars.
 */

import { z } from 'zod';

const skipEnvValidation =
  process.env.SKIP_ENV_VALIDATION === '1' ||
  process.env.SKIP_ENV_VALIDATION === 'true';

const envSchema = z
  .object({
    CLERK_SECRET_KEY: z.string(),
    DATABASE_URL: z.string().url(),
    // Optional: Heroku Postgres sets DATABASE_URL by default, but not DIRECT_URL.
    // When unset, we fall back to DATABASE_URL.
    DIRECT_URL: z.string().url().optional(),
    /** Same `pk_*` value as `NEXT_PUBLIC_*` — preferred at runtime on Docker/Heroku (not inlined at build). */
    CLERK_PUBLISHABLE_KEY: z.string().optional(),
    /** Inlined into client bundles at `next build`; required unless `CLERK_PUBLISHABLE_KEY` is set. */
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']),
    SENTRY_DSN: z.string().url(),
    OPENAI_API_KEY: z.string().optional(),
    UPSTASH_REDIS_REST_URL: z.string().url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
    QSTASH_TOKEN: z.string().optional(),
    QSTASH_CURRENT_SIGNING_KEY: z.string().optional(),
    QSTASH_NEXT_SIGNING_KEY: z.string().optional(),

    UPSTASH_WORKFLOW_URL: z.string().url().optional(),
    AWS_REGION: z.string(),
    AWS_ACCESS_KEY_ID: z.string(),
    AWS_SECRET_ACCESS_KEY: z.string(),
    AWS_BUCKET_NAME: z.string(),
    AWS_BUCKET_ENV_NAME: z.string(),
    ANTHROPIC_API_KEY: z.string().optional(),
    AI_CHAT_PROVIDER: z.enum(['anthropic', 'openai']).optional(),
    AI_CHAT_MODEL: z.string().optional(),
    AI_FAST_MODEL: z.string().optional(),
    AI_EMBEDDING_MODEL: z.string().optional(),
    COURIER_AUTH_TOKEN: z.string().optional(),
    NEXT_PUBLIC_GOOGLE_ANALYTICS_ID: z.string().optional(),
    NEXT_PUBLIC_COURIER_INBOX_ENABLED: z.string().optional(),
    E2E_CLERK_TEST_USER_USERNAME: z.string().optional(),
    E2E_CLERK_TEST_USER_PASSWORD: z.string().optional(),
    /** Shared secret for Next.js → Python API internal calls. */
    INTERNAL_API_KEY: z.string().optional(),
    /** URL of the Python FastAPI service (Wave 5, optional module). */
    PYTHON_API_URL: z.string().url().optional(),
    /** URL of the Rust API service (Wave 6, optional module). */
    RUST_API_URL: z.string().url().optional(),
  })
  .refine(
    (data) => {
      if (data.NEXT_PUBLIC_COURIER_INBOX_ENABLED === 'true') {
        return !!data.COURIER_AUTH_TOKEN;
      }
      return true;
    },
    {
      message:
        'COURIER_AUTH_TOKEN must be set when NEXT_PUBLIC_COURIER_INBOX_ENABLED is true',
    },
  )
  .refine(
    (data) => {
      const fromClerk = data.CLERK_PUBLISHABLE_KEY?.trim();
      const fromNext = data.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
      return Boolean(fromClerk || fromNext);
    },
    {
      message:
        'Set CLERK_PUBLISHABLE_KEY and/or NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY (Clerk publishable key)',
      path: ['CLERK_PUBLISHABLE_KEY'],
    },
  );

export type Env = z.infer<typeof envSchema>;

export const env: Env = (() => {
  if (skipEnvValidation) {
    return process.env as unknown as Env;
  }

  const _env = envSchema.safeParse(process.env);
  if (!_env.success) {
    throw new Error(
      '❌ Invalid environment variables: ' +
        JSON.stringify(_env.error.format(), null, 4),
    );
  }
  return {
    ..._env.data,
    DIRECT_URL: _env.data.DIRECT_URL ?? _env.data.DATABASE_URL,
  };
})();
