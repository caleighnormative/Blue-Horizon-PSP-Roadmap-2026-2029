import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';

import { env } from '~/server/env';

const providers = { anthropic, openai } as const;
type Provider = keyof typeof providers;

const chatProvider: Provider = env.AI_CHAT_PROVIDER ?? 'anthropic';

const defaultChatModelId =
  chatProvider === 'openai' ? 'gpt-4o' : 'claude-sonnet-4-6';
const defaultFastModelId =
  chatProvider === 'openai' ? 'gpt-4o-mini' : 'claude-haiku-4-5-20251001';

/** Empty / whitespace env values are common; `??` alone does not treat "" as unset. */
function nonEmptyEnvString(value: string | undefined): string | undefined {
  const t = value?.trim();
  return t ? t : undefined;
}

/**
 * Picks a model id for the active provider. When unset, uses provider defaults.
 * If the explicit id clearly belongs to the other provider (e.g. Claude ids with
 * `openai()`), falls back to the default for the active provider.
 */
export function resolveLanguageModelId(
  provider: Provider,
  explicit: string | undefined,
  fallback: string,
): string {
  const resolved = nonEmptyEnvString(explicit) ?? fallback;
  if (provider === 'openai' && resolved.startsWith('claude-')) {
    return fallback;
  }
  if (provider === 'anthropic' && /^(gpt-|chatgpt-|o[0-9])/i.test(resolved)) {
    return fallback;
  }
  return resolved;
}

const chatModelId = resolveLanguageModelId(
  chatProvider,
  env.AI_CHAT_MODEL,
  defaultChatModelId,
);
const fastModelId = resolveLanguageModelId(
  chatProvider,
  env.AI_FAST_MODEL,
  defaultFastModelId,
);

export const chatModel = providers[chatProvider](chatModelId);

export const fastModel = providers[chatProvider](fastModelId);

export const embeddingModel = openai.embedding(
  nonEmptyEnvString(env.AI_EMBEDDING_MODEL) ?? 'text-embedding-3-small',
);

/** Uses `process.env` so checks match the AI SDK and Vitest `vi.stubEnv`. */
export function getChatProviderApiKeyError(): string | null {
  const provider = (process.env.AI_CHAT_PROVIDER ?? 'anthropic') as Provider;
  if (provider === 'openai') {
    return process.env.OPENAI_API_KEY ? null : 'OPENAI_API_KEY is not set';
  }
  return process.env.ANTHROPIC_API_KEY ? null : 'ANTHROPIC_API_KEY is not set';
}
