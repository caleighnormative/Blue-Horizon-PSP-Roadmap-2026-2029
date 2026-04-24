/**
 * Healthcheck API smoke tests — verify the tRPC healthcheck endpoint is
 * reachable and returns a well-formed response.  The DB may or may not be
 * available in all environments; both outcomes are handled gracefully.
 */
import { test, expect } from '@playwright/test';

// tRPC v11 with SuperJSON requires ?batch=1 for array responses.
// Success shape:  [{ result: { data: { json: { ... } } } }]
// Error shape:    [{ error: { json: { data: { code: '...' } } } }]
const ENDPOINT = '/api/trpc/healthcheck.readiness?batch=1';

test.describe('Healthcheck API', () => {
  test('endpoint responds with HTTP 200', async ({ request }) => {
    // tRPC always returns 200; errors are encoded in the response body
    const response = await request.get(ENDPOINT);
    expect(response.status()).toBe(200);
  });

  test('response is a valid tRPC batch envelope', async ({ request }) => {
    const response = await request.get(ENDPOINT);
    const body = await response.json();

    // tRPC batch responses are arrays
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);

    const item = body[0];
    // Either a successful result or a tRPC error — both have a defined shape
    const hasResult = 'result' in item;
    const hasError = 'error' in item;
    expect(hasResult || hasError).toBe(true);
  });

  test('successful response contains expected health fields', async ({
    request,
  }) => {
    const response = await request.get(ENDPOINT);
    const body = await response.json();
    const item = body[0];

    // SuperJSON wraps the payload: result.data.json / error.json.data
    if (item.result?.data?.json) {
      // DB is reachable in this environment
      expect(item.result.data.json).toMatchObject({
        status: 'healthy',
        database: 'connected',
        timestamp: expect.any(String),
      });
    } else {
      // DB not available (CI / offline) — verify the error shape instead
      expect(item.error).toBeDefined();
      expect(item.error.json?.data?.code).toBe('INTERNAL_SERVER_ERROR');
    }
  });
});
