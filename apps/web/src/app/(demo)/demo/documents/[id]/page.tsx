import { cache } from 'react';

import type { Metadata } from 'next';

import { createCaller } from '~/server/routers/_app';
import { createContext } from '~/server/context';
import { HydrateClient, serverTrpc } from '~/trpc/server';

import DocumentDetailClient from './DocumentDetailClient';

const getDocument = cache(async (id: string) =>
  createCaller(createContext).document.byId({ id }),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const document = await getDocument(id);
    return { title: `Documents / ${document.title}` };
  } catch {
    return { title: 'Document Detail' };
  }
}

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  void serverTrpc.document.byId.prefetch({ id });
  return (
    <HydrateClient>
      <DocumentDetailClient id={id} />
    </HydrateClient>
  );
}
