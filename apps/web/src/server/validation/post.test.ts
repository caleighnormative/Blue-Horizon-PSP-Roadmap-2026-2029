import { addPostSchemaValidation } from '~/server/validation/post';

describe('addPostSchemaValidation', () => {
  it('accepts a valid URL', () => {
    const result = addPostSchemaValidation.safeParse({
      url: 'https://example.com',
    });
    expect(result.success).toBe(true);
  });

  it('accepts an optional UUID id with a valid URL', () => {
    const result = addPostSchemaValidation.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      url: 'https://example.com',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-URL string', () => {
    const result = addPostSchemaValidation.safeParse({ url: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing URL', () => {
    const result = addPostSchemaValidation.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejects an invalid UUID format for id', () => {
    const result = addPostSchemaValidation.safeParse({
      id: 'not-a-uuid',
      url: 'https://example.com',
    });
    expect(result.success).toBe(false);
  });

  it('accepts http URLs', () => {
    const result = addPostSchemaValidation.safeParse({
      url: 'http://example.com/path?query=1',
    });
    expect(result.success).toBe(true);
  });
});
