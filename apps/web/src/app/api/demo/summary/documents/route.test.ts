/* eslint-disable @typescript-eslint/no-explicit-any */
vi.mock('@clerk/nextjs/server', () => ({
  currentUser: vi.fn(),
  clerkMiddleware: vi.fn(),
  createRouteMatcher: vi.fn(),
}));
vi.mock('~/server/prisma', () => ({
  prisma: { document: { findUnique: vi.fn() } },
}));
vi.mock('~/server/lib/upstash', () => ({
  rateLimiter: null,
  redis: null,
  workflowClient: null,
}));
vi.mock('@ai-sdk/anthropic', () => ({ anthropic: vi.fn() }));
vi.mock('ai', () => ({ streamText: vi.fn() }));

import { currentUser } from '@clerk/nextjs/server';

import { POST } from './route';

function req(body: object = {}) {
  return new Request('http://localhost/api/demo/summary/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/demo/summary/documents', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns 401 when unauthenticated', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    (currentUser as any).mockResolvedValue(null);

    const res = await POST(req({ prompt: 'doc-id' }));

    expect(res.status).toBe(401);
  });

  it('throws when ANTHROPIC_API_KEY is not set', async () => {
    (currentUser as any).mockResolvedValue({ id: 'user_1' });
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    await expect(POST(req({ prompt: 'doc-id' }))).rejects.toThrow(
      'ANTHROPIC_API_KEY is not set',
    );
  });
});
