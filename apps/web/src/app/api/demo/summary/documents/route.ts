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

  const document = await prisma.document.findUnique({
    where: { id: prompt },
    select: {
      title: true,
      content: true,
      uploadStatus: true,
    },
  });

  if (!document) {
    throw Error(`No document with id '${prompt}'`);
  }

  if (document.uploadStatus !== 'PROCESSED' || !document.content) {
    throw Error('Document has not been processed yet');
  }

  const content = document.content;

  const result = streamText({
    model: fastModel,
    prompt: `Summarize this content in 3 sentences. Title of content: ${document.title}. Body of content: ${content.slice(0, 5000)}`,
  });

  return result.toUIMessageStreamResponse();
}
