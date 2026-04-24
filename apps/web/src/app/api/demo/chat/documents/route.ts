import { streamText, convertToModelMessages } from 'ai';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { currentUser } from '@clerk/nextjs/server';

import { chatModel, getChatProviderApiKeyError } from '~/server/lib/ai';
import { prisma } from '~/server/prisma';
import { s3client } from '~/server/lib/aws';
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

  const { messages, documentId } = await req.json();

  // Fetch document from database
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      key: true,
      title: true,
    },
  });

  if (!document) {
    throw new Error(`No document with id '${documentId}'`);
  }

  // Get file from S3
  const command = new GetObjectCommand({
    Bucket: process.env.AWS_BUCKET_NAME!,
    Key: document.key,
  });

  const response = await s3client.send(command);
  const pdfBuffer = await response.Body?.transformToByteArray();

  if (!pdfBuffer) {
    throw new Error('Could not read PDF file');
  }

  const modelMessages = await convertToModelMessages(messages);

  const result = streamText({
    model: chatModel,
    system:
      'You are a helpful assistant working at a human centered design consultancy. Please help answer questions about the provided document. Use no more than 50 tokens.',
    maxOutputTokens: 100,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'file',
            data: Buffer.from(pdfBuffer),
            mediaType: 'application/pdf',
          },
        ],
      },
      ...modelMessages,
    ],
  });

  return result.toUIMessageStreamResponse();
}
