import { streamText, embed, convertToModelMessages } from 'ai';
import { currentUser } from '@clerk/nextjs/server';

import {
  embeddingModel,
  fastModel,
  getChatProviderApiKeyError,
} from '~/server/lib/ai';
import { prisma } from '~/server/prisma';
import { rateLimiter } from '~/server/lib/upstash';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
  const user = await currentUser();

  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const keyError = getChatProviderApiKeyError();
  if (keyError) {
    throw Error(keyError);
  }

  if (rateLimiter) {
    const { success } = await rateLimiter.limit(user.id);
    if (!success) {
      throw Error('TOO_MANY_REQUESTS');
    }
  }

  const { messages } = await req.json();

  if (!messages?.length) {
    return new Response('No messages provided', { status: 400 });
  }

  // Get the last user message to find relevant chunks
  const lastUserMessage = messages[messages.length - 1];

  // In v6, UIMessage uses .parts instead of .content
  const lastUserText =
    lastUserMessage.parts
      ?.filter((p: { type: string }) => p.type === 'text')
      .map((p: { text: string }) => p.text)
      .join('') ?? '';

  // Vector search is optional — only runs when OPENAI_API_KEY is set
  // (embeddings stored in DocumentChunk use text-embedding-3-small)
  let context = '';
  if (process.env.OPENAI_API_KEY) {
    const { embedding } = await embed({
      model: embeddingModel,
      value: lastUserText,
    });

    const relevantChunks = await prisma.$queryRawUnsafe<{ content: string }[]>(
      `SELECT content
      FROM "DocumentChunk"
      WHERE "userId" = $1 AND "orgId" IS NULL
      ORDER BY embedding <=> $2::vector
      LIMIT 20`,
      user.id,
      embedding,
    );

    context = relevantChunks.map((chunk) => chunk.content).join('\n');
  }

  const convertedMessages = await convertToModelMessages(messages);

  const result = streamText({
    model: fastModel,
    system: `You are a helpful assistant working at a human centered design consultancy. Please keep responses concise, using no more than 300 tokens.\n\nHere is relevant context from company documents:\n\n${context}\n\nIf this context doesn't help answer the question, say "I don't have enough information to answer that question."`,
    messages: convertedMessages,
    maxOutputTokens: 400,
    temperature: 0,
  });

  return result.toUIMessageStreamResponse();
}
