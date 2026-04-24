import { cache } from 'react';

import type { Metadata } from 'next';

import { createCaller } from '~/server/routers/_app';
import { createContext } from '~/server/context';
import { HydrateClient, serverTrpc } from '~/trpc/server';

import PostDetailClient from './PostDetailClient';

const getPost = cache(async (id: string) =>
  createCaller(createContext).post.byId({ id }),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const post = await getPost(id);
    return { title: `Posts / ${post.title}` };
  } catch {
    return { title: 'Post Detail' };
  }
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  void serverTrpc.post.byId.prefetch({ id });
  return (
    <HydrateClient>
      <PostDetailClient id={id} />
    </HydrateClient>
  );
}
