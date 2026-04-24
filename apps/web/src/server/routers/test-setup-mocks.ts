/**
 * Shared vi.mock setup for server router tests.
 * Reduces duplication across healthcheck, identity, notification, post, document, and _app tests.
 * Each test file still mocks ~/server/prisma with the shape it needs.
 */
import { vi } from 'vitest';

vi.mock('@sentry/node', () => ({
  trpcMiddleware:
    () =>
    async ({ next }: { next: () => Promise<unknown> }) =>
      next(),
  captureException: vi.fn(),
}));

vi.mock('~/server/lib/upstash', () => ({
  rateLimiter: null,
  redis: null,
  workflowClient: null,
}));

vi.mock('~/server/lib/courier', () => ({ default: null }));

vi.mock('pdf-parse', () => ({
  default: vi.fn().mockResolvedValue({ text: '', info: {} }),
}));

vi.mock('~/server/env', () => ({
  env: {
    NODE_ENV: 'test' as const,
    QSTASH_NEXT_SIGNING_KEY: 'test-signing-key',
    AWS_BUCKET_NAME: 'test-bucket',
    AWS_BUCKET_ENV_NAME: 'test',
  },
}));

vi.mock('~/server/lib/aws', () => ({ s3client: { send: vi.fn() } }));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn().mockResolvedValue('https://s3.example.com/presigned'),
}));

vi.mock('@ai-sdk/openai', () => ({
  openai: Object.assign(vi.fn(), { embedding: vi.fn() }),
}));

vi.mock('ai', () => ({ generateText: vi.fn(), embedMany: vi.fn() }));

vi.mock('@langchain/textsplitters', () => ({
  RecursiveCharacterTextSplitter: vi.fn().mockImplementation(function () {
    return {
      splitText: vi.fn().mockResolvedValue([]),
    };
  }),
}));
