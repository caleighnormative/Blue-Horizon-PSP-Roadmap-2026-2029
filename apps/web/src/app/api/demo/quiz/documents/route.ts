import { streamObject } from 'ai';
import { currentUser } from '@clerk/nextjs/server';

import { fastModel, getChatProviderApiKeyError } from '~/server/lib/ai';
import { prisma } from '~/server/prisma';
import { rateLimiter } from '~/server/lib/upstash';
import { quizSchema } from '~/utils/demo/quiz';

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

  const { id } = await req.json();

  // Fetch document from database
  const document = await prisma.document.findUnique({
    where: { id },
    select: {
      key: true,
      title: true,
      content: true,
    },
  });

  if (!document?.content) {
    throw new Error(`No document or document content with id '${id}'`);
  }

  const content = document.content;

  const result = streamObject({
    model: fastModel,
    schema: quizSchema,
    prompt: `You are a helpful assistant working at a human centered design consultancy. Please generate a 3 question quiz using the provided document. Only ask about meaningful content, not trivia like the dates or the names of the authors. For each question:
    1. Write a clear question
    2. Provide 3 choices where the correct answer should be randomly placed (not always in the same position)
    3. Indicate the index (0, 1, or 2) of the correct answer
    
    Title: ${document.title}. Content: ${content.slice(0, 5000)}`,
  });

  return result.toTextStreamResponse();
}
