/* eslint-disable @typescript-eslint/no-explicit-any */
vi.mock('@clerk/nextjs/server', () => ({
  currentUser: vi.fn(),
  clerkMiddleware: vi.fn(),
  createRouteMatcher: vi.fn(),
}));
vi.mock('~/server/prisma', () => ({
  prisma: { $queryRawUnsafe: vi.fn() },
}));
vi.mock('~/server/lib/upstash', () => ({
  rateLimiter: null,
  redis: null,
  workflowClient: null,
}));
vi.mock('@ai-sdk/openai', () => ({
  openai: Object.assign(vi.fn(), { embedding: vi.fn() }),
}));
vi.mock('ai', () => ({
  streamText: vi.fn(),
  embed: vi.fn().mockResolvedValue({ embedding: [] }),
}));

import { currentUser } from '@clerk/nextjs/server';

import { POST } from './route';

function req(body: object = {}) {
  return new Request('http://localhost/api/demo/chat/vector-documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/demo/chat/vector-documents', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns 401 when unauthenticated', async () => {
    (currentUser as any).mockResolvedValue(null);
    const res = await POST(
      req({ messages: [{ role: 'user', content: 'hi' }] }),
    );
    expect(res.status).toBe(401);
  });

  it('throws when ANTHROPIC_API_KEY is not set', async () => {
    (currentUser as any).mockResolvedValue({ id: 'user_1' });
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    await expect(
      POST(req({ messages: [{ role: 'user', content: 'hi' }] })),
    ).rejects.toThrow('ANTHROPIC_API_KEY is not set');
  });
});
