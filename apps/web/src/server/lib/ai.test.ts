import { afterEach, describe, expect, it, vi } from 'vitest';

import { getChatProviderApiKeyError, resolveLanguageModelId } from './ai';

describe('getChatProviderApiKeyError', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns null when using default anthropic provider and ANTHROPIC_API_KEY is set', () => {
    vi.stubEnv('AI_CHAT_PROVIDER', undefined);
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test');
    vi.stubEnv('OPENAI_API_KEY', undefined);
    expect(getChatProviderApiKeyError()).toBeNull();
  });

  it('returns error when default anthropic provider and ANTHROPIC_API_KEY is missing', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    expect(getChatProviderApiKeyError()).toBe('ANTHROPIC_API_KEY is not set');
  });

  it('returns error when AI_CHAT_PROVIDER=openai and OPENAI_API_KEY is missing', () => {
    vi.stubEnv('AI_CHAT_PROVIDER', 'openai');
    vi.stubEnv('OPENAI_API_KEY', undefined);
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test');
    expect(getChatProviderApiKeyError()).toBe('OPENAI_API_KEY is not set');
  });

  it('returns null when AI_CHAT_PROVIDER=openai and OPENAI_API_KEY is set', () => {
    vi.stubEnv('AI_CHAT_PROVIDER', 'openai');
    vi.stubEnv('OPENAI_API_KEY', 'sk-openai-test');
    expect(getChatProviderApiKeyError()).toBeNull();
  });
});

describe('resolveLanguageModelId', () => {
  it('uses OpenAI defaults when explicit is unset and provider is openai', () => {
    expect(resolveLanguageModelId('openai', undefined, 'gpt-4o')).toBe(
      'gpt-4o',
    );
    expect(resolveLanguageModelId('openai', '   ', 'gpt-4o-mini')).toBe(
      'gpt-4o-mini',
    );
  });

  it('does not pass Claude model ids to OpenAI when explicit env copies Anthropic defaults', () => {
    expect(
      resolveLanguageModelId('openai', 'claude-sonnet-4-6', 'gpt-4o'),
    ).toBe('gpt-4o');
  });

  it('does not pass GPT-style ids to Anthropic when misconfigured', () => {
    expect(
      resolveLanguageModelId('anthropic', 'gpt-4o', 'claude-sonnet-4-6'),
    ).toBe('claude-sonnet-4-6');
  });
});
