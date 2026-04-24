import { currentUser } from '@clerk/nextjs/server';
import { streamText } from 'ai';

import { fastModel, getChatProviderApiKeyError } from '~/server/lib/ai';
import { rateLimiter } from '~/server/lib/upstash';
import { prisma } from '~/server/prisma';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
  const user = await currentUser();

  const keyError = getChatProviderApiKeyError();
  if (keyError) {
    throw Error(keyError);
  }

  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  if (rateLimiter) {
    const { success } = await rateLimiter.limit(user.id);
    if (!success) {
      throw Error('TOO_MANY_REQUESTS');
    }
  }

  const { prompt }: { prompt: string } = await req.json();

  const post = await prisma.post.findUnique({
    where: { id: prompt },
    select: {
      title: true,
      cleanContent: true,
    },
  });

  if (!post) {
    throw Error(`No post with id '${prompt}'`);
  }

  if (!post.cleanContent) {
    throw Error('Post content has not been cleaned yet');
  }

  const result = streamText({
    model: fastModel,
    prompt: `Summarize this content in 3 sentences. Title of content: ${post.title}. Body of content: ${post.cleanContent.slice(0, 5000)}`,
  });

  // Pairs with useCompletion default streamProtocol: "data" (SSE JSON chunks).
  return result.toUIMessageStreamResponse();
}
