/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared mocks: test-setup-mocks.ts
vi.mock('~/server/prisma', () => ({
  prisma: {
    user: { upsert: vi.fn(), findUnique: vi.fn() },
    post: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    document: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('~/utils/demo/posts.server', () => ({ scrapeWebsite: vi.fn() }));

import { createCaller } from '~/server/routers/_app';

function authCtx(userId: string | null = 'user_test123') {
  return {
    auth: {
      userId,
      orgId: null,
      orgRole: null,
      getToken: vi.fn().mockResolvedValue('mock-token'),
    } as any,
    req: {
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as any,
  };
}

describe('notification.getAuthToken', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws when Courier is not configured', async () => {
    // courier is mocked as null (not configured)
    await expect(
      createCaller(authCtx()).notification.getAuthToken(),
    ).rejects.toThrow('Courier is not configured');
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).notification.getAuthToken(),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
