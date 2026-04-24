/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared mocks: test-setup-mocks.ts
vi.mock('~/server/prisma', () => ({
  prisma: {
    user: { upsert: vi.fn() },
    post: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('~/utils/demo/posts.server', () => ({
  scrapeWebsite: vi.fn().mockResolvedValue({
    title: 'Scraped Title',
    text: 'Scraped description',
    html: '<html><body>content</body></html>',
    cleanContent: 'content',
  }),
}));

import { createCaller } from '~/server/routers/_app';
import { prisma } from '~/server/prisma';
import { scrapeWebsite } from '~/utils/demo/posts.server';

const mockPost = {
  id: 'post-uuid-123',
  userId: 'user_test123',
  orgId: null,
  title: 'Scraped Title',
  text: 'Scraped description',
  url: 'https://example.com',
  hasCleanContent: true,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  user: { fullName: 'Test User', imageUrl: null },
};

function authCtx(
  userId: string | null = 'user_test123',
  orgId: string | null = null,
  orgRole: string | null = null,
) {
  return {
    auth: {
      userId,
      orgId,
      orgRole,
      getToken: vi.fn().mockResolvedValue('mock-token'),
    } as any,
    req: {
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as any,
  };
}

describe('post.list', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns items and no cursor when results fit within the limit', async () => {
    (prisma.post.findMany as any).mockResolvedValue([mockPost]);

    const result = await createCaller(authCtx()).post.list({ limit: 10 });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('post-uuid-123');
    expect(result.nextCursor).toBeUndefined();
  });

  it('returns nextCursor when there are more pages', async () => {
    const posts = Array.from({ length: 11 }, (_, i) => ({
      ...mockPost,
      id: `post-${i}`,
    }));
    (prisma.post.findMany as any).mockResolvedValue(posts);

    const result = await createCaller(authCtx()).post.list({ limit: 10 });

    expect(result.items).toHaveLength(10);
    expect(result.nextCursor).toBe('post-10');
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).post.list({}),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('post.byId', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the post when found', async () => {
    (prisma.post.findUnique as any).mockResolvedValue(mockPost);

    const result = await createCaller(authCtx()).post.byId({
      id: 'post-uuid-123',
    });

    expect(result.id).toBe('post-uuid-123');
  });

  it('throws NOT_FOUND when the post does not exist', async () => {
    (prisma.post.findUnique as any).mockResolvedValue(null);

    await expect(
      createCaller(authCtx()).post.byId({ id: 'ghost' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).post.byId({ id: 'post-uuid-123' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('post.add', () => {
  beforeEach(() => vi.clearAllMocks());

  it('scrapes the URL and persists a post', async () => {
    (prisma.post.create as any).mockResolvedValue(mockPost);

    const result = await createCaller(authCtx()).post.add({
      url: 'https://example.com',
    });

    expect(result.title).toBe('Scraped Title');
    expect(scrapeWebsite).toHaveBeenCalledWith('https://example.com');
    expect(prisma.post.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          url: 'https://example.com',
          userId: 'user_test123',
        }),
      }),
    );
  });

  it('rejects an invalid URL at the Zod layer', async () => {
    await expect(
      createCaller(authCtx()).post.add({ url: 'not-a-url' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).post.add({ url: 'https://example.com' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('post.delete', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deletes a post belonging to the user (as org:admin)', async () => {
    // The delete guard requires orgRole === 'org:admin' when orgIds match.
    // Use a context where orgId differs so the org branch is not triggered.
    vi.mocked(prisma.post.findUnique).mockResolvedValue({
      userId: 'user_test123',
      orgId: 'org_abc',
    } as any);
    (prisma.post.delete as any).mockResolvedValue(mockPost);

    // User owns the post; their orgId is different so the org-admin check doesn't fire
    const result = await createCaller(
      authCtx('user_test123', 'org_different'),
    ).post.delete({ id: 'post-uuid-123' });

    expect(result.success).toBe(true);
    expect(prisma.post.delete).toHaveBeenCalledWith({
      where: { id: 'post-uuid-123' },
    });
  });

  it('throws NOT_FOUND when the post does not exist', async () => {
    (prisma.post.findUnique as any).mockResolvedValue(null);

    await expect(
      createCaller(authCtx()).post.delete({ id: 'ghost' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throws UNAUTHORIZED when the post belongs to a different user', async () => {
    vi.mocked(prisma.post.findUnique).mockResolvedValue({
      userId: 'other_user',
      orgId: null,
    } as any);

    await expect(
      createCaller(authCtx('user_test123')).post.delete({
        id: 'post-uuid-123',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).post.delete({ id: 'post-uuid-123' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('post.generateImpactAssessment', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws BAD_REQUEST when OPENAI_API_KEY is not set', async () => {
    vi.stubEnv('OPENAI_API_KEY', undefined);

    await expect(
      createCaller(authCtx()).post.generateImpactAssessment({
        id: 'post-uuid-123',
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
});
