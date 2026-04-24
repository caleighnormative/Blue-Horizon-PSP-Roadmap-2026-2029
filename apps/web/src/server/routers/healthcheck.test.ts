/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared mocks: test-setup-mocks.ts. Only prisma shape is specific here.
vi.mock('~/server/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

vi.mock('~/utils/demo/posts.server', () => ({ scrapeWebsite: vi.fn() }));

import { createCaller } from '~/server/routers/_app';
import { prisma } from '~/server/prisma';

function makeCtx() {
  return {
    auth: { userId: null, orgId: null, orgRole: null } as any,
    req: {
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as any,
  };
}

describe('healthcheck.readiness', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns healthy status when the database responds', async () => {
    (prisma.$queryRaw as any).mockResolvedValue([{ '?column?': 1 }]);

    const result = await createCaller(makeCtx()).healthcheck.readiness();

    expect(result.status).toBe('healthy');
    expect(result.database).toBe('connected');
    expect(typeof result.timestamp).toBe('string');
  });

  it('throws INTERNAL_SERVER_ERROR when the database is unreachable', async () => {
    (prisma.$queryRaw as any).mockRejectedValue(new Error('DB down'));

    await expect(
      createCaller(makeCtx()).healthcheck.readiness(),
    ).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
  });

  // healthcheck.readiness is a publicProcedure — no auth required
  it('is accessible without authentication', async () => {
    (prisma.$queryRaw as any).mockResolvedValue([]);

    await expect(
      createCaller(makeCtx()).healthcheck.readiness(),
    ).resolves.toBeDefined();
  });
});
