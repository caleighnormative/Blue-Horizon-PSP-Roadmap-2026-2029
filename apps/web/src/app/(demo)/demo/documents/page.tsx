import type { Metadata } from 'next';

import { getChatProviderApiKeyError } from '~/server/lib/ai';
import { HydrateClient, serverTrpc } from '~/trpc/server';

import DocumentsListClient from './DocumentsListClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Documents' };

export default async function DocumentsPage() {
  void serverTrpc.document.list.prefetchInfinite({ limit: 5 });

  return (
    <HydrateClient>
      <DocumentsListClient enableAi={getChatProviderApiKeyError() === null} />
    </HydrateClient>
  );
}
