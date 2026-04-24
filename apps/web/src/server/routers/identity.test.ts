/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared mocks: test-setup-mocks.ts
vi.mock('~/server/prisma', () => ({
  prisma: {
    user: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('~/utils/demo/posts.server', () => ({ scrapeWebsite: vi.fn() }));

import { createCaller } from '~/server/routers/_app';
import { prisma } from '~/server/prisma';

const mockUser = {
  id: 'user_test123',
  email: 'test@example.com',
  fullName: 'Test User',
  imageUrl: 'https://example.com/avatar.jpg',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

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

describe('identity.sync', () => {
  beforeEach(() => vi.clearAllMocks());

  it('upserts a user and returns the record', async () => {
    (prisma.user.upsert as any).mockResolvedValue(mockUser);

    const result = await createCaller(authCtx()).identity.sync({
      id: 'user_test123',
      email: 'test@example.com',
      fullName: 'Test User',
      imageUrl: 'https://example.com/avatar.jpg',
    });

    expect(result).toEqual(mockUser);
    expect(prisma.user.upsert as any).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user_test123' },
        update: {
          email: 'test@example.com',
          fullName: 'Test User',
          imageUrl: 'https://example.com/avatar.jpg',
        },
        create: {
          id: 'user_test123',
          email: 'test@example.com',
          fullName: 'Test User',
          imageUrl: 'https://example.com/avatar.jpg',
        },
      }),
    );
  });

  it('accepts null fields for optional user properties', async () => {
    (prisma.user.upsert as any).mockResolvedValue({
      ...mockUser,
      email: null,
      fullName: null,
      imageUrl: null,
    });

    const result = await createCaller(authCtx()).identity.sync({
      id: 'user_test123',
      email: null,
      fullName: null,
      imageUrl: null,
    });

    expect(result.id).toBe('user_test123');
  });

  it('throws UNAUTHORIZED when called without a session', async () => {
    await expect(
      createCaller(authCtx(null)).identity.sync({
        id: 'user_test123',
        email: null,
        fullName: null,
        imageUrl: null,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('identity.current', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the authenticated user', async () => {
    (prisma.user.findUnique as any).mockResolvedValue(mockUser);

    const result = await createCaller(authCtx()).identity.current();

    expect(result).toEqual(mockUser);
    expect(prisma.user.findUnique as any).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'user_test123' } }),
    );
  });

  it('returns null when the user has not been synced yet', async () => {
    (prisma.user.findUnique as any).mockResolvedValue(null);

    const result = await createCaller(authCtx()).identity.current();

    expect(result).toBeNull();
  });

  it('throws UNAUTHORIZED when called without a session', async () => {
    await expect(
      createCaller(authCtx(null)).identity.current(),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
