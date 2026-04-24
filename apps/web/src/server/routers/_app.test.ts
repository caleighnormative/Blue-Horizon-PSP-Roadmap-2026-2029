/**
 * Router structure regression guard.
 *
 * These tests verify that every top-level router and its procedures are still
 * accessible after dependency upgrades.  They are intentionally lightweight —
 * they do NOT execute procedure logic, they only confirm that the router tree
 * hasn't changed shape.  Add a new entry whenever a new router/procedure is
 * added so the guard stays complete.
 *
 * Shared mocks: test-setup-mocks.ts. Full prisma shape needed for _app import.
 */
vi.mock('~/server/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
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
  },
}));

vi.mock('~/utils/demo/posts.server', () => ({ scrapeWebsite: vi.fn() }));

import { appRouter } from '~/server/routers/_app';

// Cast once — _def.procedures is typed as a nested object but tRPC resolves
// keys as flat dot-notation strings at the HTTP layer.
const procedures = appRouter._def.procedures as Record<string, unknown>;

describe('appRouter structure', () => {
  it('exposes the healthcheck router', () => {
    expect(procedures['healthcheck.readiness']).toBeDefined();
  });

  it('exposes all identity procedures', () => {
    expect(procedures['identity.sync']).toBeDefined();
    expect(procedures['identity.current']).toBeDefined();
  });

  it('exposes all post procedures', () => {
    expect(procedures['post.list']).toBeDefined();
    expect(procedures['post.byId']).toBeDefined();
    expect(procedures['post.add']).toBeDefined();
    expect(procedures['post.delete']).toBeDefined();
    expect(procedures['post.generateImpactAssessment']).toBeDefined();
  });

  it('exposes all document procedures', () => {
    expect(procedures['document.list']).toBeDefined();
    expect(procedures['document.byId']).toBeDefined();
    expect(procedures['document.createUploadUrl']).toBeDefined();
    expect(procedures['document.createDownloadUrl']).toBeDefined();
    expect(procedures['document.delete']).toBeDefined();
    expect(procedures['document.confirmUpload']).toBeDefined();
    expect(procedures['document._processDocument']).toBeDefined();
    expect(procedures['document._cleanupStaleDocuments']).toBeDefined();
  });

  it('exposes the notification router', () => {
    expect(procedures['notification.getAuthToken']).toBeDefined();
  });
});
