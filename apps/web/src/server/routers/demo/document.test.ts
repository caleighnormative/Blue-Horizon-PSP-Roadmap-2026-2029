/* eslint-disable @typescript-eslint/no-explicit-any */
// Shared mocks: test-setup-mocks.ts. document router needs prisma.document + $transaction.
vi.mock('~/server/prisma', () => ({
  prisma: {
    user: { upsert: vi.fn() },
    document: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
    $executeRawUnsafe: vi.fn(),
  },
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi
    .fn()
    .mockResolvedValue('https://s3.example.com/presigned-url'),
}));

import { createCaller } from '~/server/routers/_app';
import { prisma } from '~/server/prisma';
import { s3client } from '~/server/lib/aws';

const mockDocument = {
  id: 'doc-uuid-123',
  userId: 'user_test123',
  orgId: null,
  title: 'test.pdf',
  filename: 'test.pdf',
  filesize: 1024,
  mimeType: 'application/pdf',
  key: 'documents/test/user_test123/personal/doc-uuid-123/test.pdf',
  uploadStatus: 'PENDING' as const,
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
      headers: { host: 'localhost:3000' },
      socket: { remoteAddress: '127.0.0.1' },
    } as any,
  };
}

describe('document.list', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns items with no cursor when all fit within the limit', async () => {
    (prisma.document.findMany as any).mockResolvedValue([mockDocument]);

    const result = await createCaller(authCtx()).document.list({ limit: 10 });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('doc-uuid-123');
    expect(result.nextCursor).toBeUndefined();
  });

  it('returns nextCursor when there are more pages', async () => {
    const docs = Array.from({ length: 11 }, (_, i) => ({
      ...mockDocument,
      id: `doc-${i}`,
    }));
    (prisma.document.findMany as any).mockResolvedValue(docs);

    const result = await createCaller(authCtx()).document.list({ limit: 10 });

    expect(result.items).toHaveLength(10);
    expect(result.nextCursor).toBe('doc-10');
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).document.list({}),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('document.byId', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the document for the owning user', async () => {
    (prisma.document.findUnique as any).mockResolvedValue(mockDocument);

    const result = await createCaller(authCtx()).document.byId({
      id: 'doc-uuid-123',
    });

    expect(result.id).toBe('doc-uuid-123');
  });

  it('throws NOT_FOUND when document does not exist', async () => {
    (prisma.document.findUnique as any).mockResolvedValue(null);

    await expect(
      createCaller(authCtx()).document.byId({ id: 'ghost' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throws UNAUTHORIZED when document belongs to a different user/org', async () => {
    (prisma.document.findUnique as any).mockResolvedValue({
      ...mockDocument,
      userId: 'other_user',
      orgId: 'other_org',
    });

    await expect(
      createCaller(authCtx('user_test123', null)).document.byId({
        id: 'doc-uuid-123',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).document.byId({ id: 'doc-uuid-123' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('document.createUploadUrl', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a presigned URL and creates a document record', async () => {
    (prisma.document.create as any).mockResolvedValue(mockDocument);

    const result = await createCaller(authCtx()).document.createUploadUrl({
      filename: 'test.pdf',
      filesize: 1024,
      mimeType: 'application/pdf',
    });

    expect(result.uploadUrl).toBe('https://s3.example.com/presigned-url');
    expect(result.document.filename).toBe('test.pdf');
    expect(prisma.document.create).toHaveBeenCalled();
  });

  it('rejects non-PDF mime types', async () => {
    await expect(
      createCaller(authCtx()).document.createUploadUrl({
        filename: 'photo.png',
        filesize: 512,
        mimeType: 'image/png',
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('rejects files larger than 10 MB', async () => {
    await expect(
      createCaller(authCtx()).document.createUploadUrl({
        filename: 'huge.pdf',
        filesize: 11 * 1024 * 1024,
        mimeType: 'application/pdf',
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).document.createUploadUrl({
        filename: 'test.pdf',
        filesize: 1024,
        mimeType: 'application/pdf',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('document.delete', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deletes from S3 and the database (user owns doc, different org)', async () => {
    (prisma.document.findUnique as any).mockResolvedValue({
      userId: 'user_test123',
      orgId: 'org_abc',
      key: mockDocument.key,
    } as any);
    (s3client.send as any).mockResolvedValue({} as any);
    (prisma.document.delete as any).mockResolvedValue(mockDocument);

    const result = await createCaller(
      authCtx('user_test123', 'org_different'),
    ).document.delete({ id: 'doc-uuid-123' });

    expect(result.success).toBe(true);
    expect(s3client.send).toHaveBeenCalled();
    expect(prisma.document.delete).toHaveBeenCalledWith({
      where: { id: 'doc-uuid-123' },
    });
  });

  it('throws NOT_FOUND when the document does not exist', async () => {
    (prisma.document.findUnique as any).mockResolvedValue(null);

    await expect(
      createCaller(authCtx()).document.delete({ id: 'ghost' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throws INTERNAL_SERVER_ERROR when S3 deletion fails', async () => {
    (prisma.document.findUnique as any).mockResolvedValue({
      userId: 'user_test123',
      orgId: 'org_different',
      key: 'some/key',
    } as any);
    (s3client.send as any).mockRejectedValue(new Error('S3 error'));

    await expect(
      createCaller(authCtx('user_test123', 'org_other')).document.delete({
        id: 'doc-uuid-123',
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
  });

  it('throws UNAUTHORIZED without a session', async () => {
    await expect(
      createCaller(authCtx(null)).document.delete({ id: 'doc-uuid-123' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('document._cleanupStaleDocuments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('marks stale documents as UNPROCESSED and returns them', async () => {
    const staleDocs = [
      {
        id: 'doc-stale-1',
        userId: 'user1',
        filename: 'stale.pdf',
        uploadStatus: 'PENDING',
      },
    ];
    (prisma.document.findMany as any).mockResolvedValue(staleDocs as any);
    (prisma.document.update as any).mockResolvedValue({} as any);

    const result = await createCaller(
      authCtx(),
    ).document._cleanupStaleDocuments({ secretKey: 'test-signing-key' });

    expect(result).toEqual(staleDocs);
    expect(prisma.document.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { uploadStatus: 'UNPROCESSED' } }),
    );
  });

  it('throws UNAUTHORIZED when the secret key is wrong', async () => {
    await expect(
      createCaller(authCtx()).document._cleanupStaleDocuments({
        secretKey: 'wrong-key',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  // _cleanupStaleDocuments is a publicProcedure (called by Qstash scheduler)
  it('is callable without a user session', async () => {
    (prisma.document.findMany as any).mockResolvedValue([]);

    const result = await createCaller({
      auth: { userId: null, orgId: null, orgRole: null } as any,
      req: {
        headers: {},
        socket: { remoteAddress: '127.0.0.1' },
      } as any,
    }).document._cleanupStaleDocuments({ secretKey: 'test-signing-key' });

    expect(result).toEqual([]);
  });
});
