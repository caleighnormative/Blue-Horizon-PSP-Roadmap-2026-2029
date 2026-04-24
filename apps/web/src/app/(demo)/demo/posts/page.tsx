import type { Metadata } from 'next';

import { HydrateClient, serverTrpc } from '~/trpc/server';

import PostsListClient from './PostsListClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Posts' };

export default async function PostsPage() {
  void serverTrpc.post.list.prefetchInfinite({ limit: 5 });

  return (
    <HydrateClient>
      <PostsListClient
        enableAiPostActions={Boolean(
          process.env.ANTHROPIC_API_KEY?.length ||
          process.env.OPENAI_API_KEY?.length,
        )}
      />
    </HydrateClient>
  );
}
