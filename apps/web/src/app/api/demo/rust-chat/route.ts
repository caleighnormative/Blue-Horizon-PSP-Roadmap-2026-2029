import { currentUser } from '@clerk/nextjs/server';
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
} from 'ai';

import { fastModel, getChatProviderApiKeyError } from '~/server/lib/ai';
import { rateLimiter } from '~/server/lib/upstash';
import { env } from '~/server/env';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export interface RustEnhanceResult {
  system_prompt: string;
  keywords: string[];
  topic: string;
  processing_us: number;
}

export interface PythonAnalyzeResult {
  sentiment: string;
  intent: string;
  processing_ms: number;
}

export interface ServiceStats {
  rust: RustEnhanceResult | null;
  python: PythonAnalyzeResult | null;
}

const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful AI assistant. Answer clearly and concisely.';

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

  const rustUrl = env.RUST_API_URL;
  const pythonUrl = env.PYTHON_API_URL;
  const internalKey = env.INTERNAL_API_KEY;

  const { messages } = await req.json();

  if (!messages?.length) {
    return new Response('No messages provided', { status: 400 });
  }

  // Extract the last user message text to send to the enhancement endpoints.
  const lastUserMessage = messages[messages.length - 1];
  const lastUserText: string =
    lastUserMessage.parts
      ?.filter((p: { type: string }) => p.type === 'text')
      .map((p: { text: string }) => p.text)
      .join('') ?? '';

  // ── Call both service APIs concurrently (both optional) ───────────────────
  const [rustStats, pythonStats] = await Promise.all([
    rustUrl && internalKey
      ? fetch(`${rustUrl}/demo/chat/enhance`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Api-Key': internalKey,
          },
          body: JSON.stringify({ text: lastUserText }),
          signal: AbortSignal.timeout(2000),
        })
          .then((res) =>
            res.ok ? (res.json() as Promise<RustEnhanceResult>) : null,
          )
          .catch(() => null)
      : Promise.resolve(null),

    pythonUrl && internalKey
      ? fetch(`${pythonUrl}/demo/chat/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Api-Key': internalKey,
          },
          body: JSON.stringify({ text: lastUserText }),
          signal: AbortSignal.timeout(2000),
        })
          .then((res) =>
            res.ok ? (res.json() as Promise<PythonAnalyzeResult>) : null,
          )
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const systemPrompt = rustStats?.system_prompt ?? DEFAULT_SYSTEM_PROMPT;
  const convertedMessages = await convertToModelMessages(messages);

  // ── Stream: write stats as a single part, then merge AI text stream ─────
  // Both stats are combined into one write() call — multiple write() calls
  // before writer.merge() cause the SDK to split them into a separate
  // empty message from the LLM text.
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      if (rustStats ?? pythonStats) {
        writer.write({
          type: 'data-service-stats',
          data: { rust: rustStats ?? null, python: pythonStats ?? null },
        } as Parameters<typeof writer.write>[0]);
      }

      const result = streamText({
        model: fastModel,
        system: systemPrompt,
        messages: convertedMessages,
        maxOutputTokens: 400,
      });

      writer.merge(result.toUIMessageStream());
    },
    onError: () => 'An error occurred during streaming.',
  });

  return createUIMessageStreamResponse({ stream });
}
