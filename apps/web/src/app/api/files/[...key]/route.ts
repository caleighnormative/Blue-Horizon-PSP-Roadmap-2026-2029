/**
 * Next.js streaming proxy for S3 file downloads.
 *
 * Client components cannot call the Python API directly (mutator.ts is server-only
 * and INTERNAL_API_KEY must never reach the browser). This route proxies authenticated
 * file stream requests from the browser → Next.js server → Python /files/{key}/stream.
 *
 * Usage from client:  fetch('/api/files/some/path/to/file.pdf', { headers: { Range: '...' } })
 */

import { auth } from '@clerk/nextjs/server';

import { prisma } from '~/server/prisma';

const PYTHON_API_URL = process.env.PYTHON_API_URL ?? 'http://localhost:8000';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? '';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { userId, orgId } = await auth();
  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { key } = await params;
  // Raw path for DB lookup (stored as-is in Document.key).
  const filePath = key.join('/');
  // Percent-encoded path for the upstream URL — handles keys with spaces, ?, #, etc.
  const encodedPath = key.map(encodeURIComponent).join('/');

  // Authorization: verify the document belongs to the requesting user or their org.
  // Prevents a logged-in user from fetching another user's file by guessing the key.
  const doc = await prisma.document.findFirst({
    where: {
      key: filePath,
      OR: [{ userId }, ...(orgId ? [{ orgId }] : [])],
    },
    select: { id: true },
  });
  if (!doc) {
    return new Response('Forbidden', { status: 403 });
  }

  const rangeHeader = request.headers.get('range');

  const upstream = await fetch(
    `${PYTHON_API_URL}/files/${encodedPath}/stream`,
    {
      headers: {
        'X-Internal-Api-Key': INTERNAL_API_KEY,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      },
    },
  );

  const headers = new Headers();
  const contentType = upstream.headers.get('content-type');
  const contentLength = upstream.headers.get('content-length');
  const contentRange = upstream.headers.get('content-range');

  if (contentType) headers.set('content-type', contentType);
  if (contentLength) headers.set('content-length', contentLength);
  if (contentRange) headers.set('content-range', contentRange);

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
