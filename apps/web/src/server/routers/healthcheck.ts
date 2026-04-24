import { TRPCError } from '@trpc/server';

import { router, publicProcedure } from '~/server/trpc';
import { prisma } from '~/server/prisma';
import { rateLimiter } from '~/server/lib/upstash';
import { env } from '~/server/env';

interface ServicePingResult {
  ok: boolean;
  latencyMs: number;
}

/**
 * Extract the real client IP from request headers.
 * x-forwarded-for can be a comma-separated list (client, proxy1, proxy2…);
 * take the first entry so rate limiting keys on the originating IP.
 */
function getClientIp(
  req: { headers: { get(name: string): string | null } } | null | undefined,
): string {
  const raw =
    req?.headers.get('x-forwarded-for') ??
    req?.headers.get('x-real-ip') ??
    'unknown';
  return raw.split(',')[0].trim();
}

async function pingService(baseUrl: string): Promise<ServicePingResult> {
  const start = Date.now();
  try {
    const res = await fetch(`${baseUrl}/health/ready`, {
      signal: AbortSignal.timeout(3000),
    });
    return { ok: res.ok, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  }
}

export const healthcheckRouter = router({
  // Check by running GET /api/trpc/healthcheck.readiness
  readiness: publicProcedure.query(async ({ ctx }) => {
    if (rateLimiter) {
      const ip = getClientIp(ctx.req);
      const { success } = await rateLimiter.limit(ip);
      if (!success) {
        throw new TRPCError({ code: 'TOO_MANY_REQUESTS' });
      }
    }

    try {
      // Test database connection with a simple query
      await prisma.$queryRaw`SELECT 1`;

      return {
        status: 'healthy',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Health check failed',
        cause: error,
      });
    }
  }),

  /**
   * Ping the status of optional internal services (Python API, Rust API).
   * Returns null for any service whose URL is not configured.
   * Health endpoints are public — no internal key required.
   */
  serviceStatus: publicProcedure.query(async ({ ctx }) => {
    if (rateLimiter) {
      const ip = getClientIp(ctx.req);
      const { success } = await rateLimiter.limit(ip);
      if (!success) {
        throw new TRPCError({ code: 'TOO_MANY_REQUESTS' });
      }
    }

    const pythonUrl = env.PYTHON_API_URL ?? null;
    const rustUrl = env.RUST_API_URL ?? null;

    const [python, rust] = await Promise.all([
      pythonUrl ? pingService(pythonUrl) : Promise.resolve(null),
      rustUrl ? pingService(rustUrl) : Promise.resolve(null),
    ]);

    return {
      python: pythonUrl ? { enabled: true as const, ...python! } : null,
      rust: rustUrl ? { enabled: true as const, ...rust! } : null,
    };
  }),
});
