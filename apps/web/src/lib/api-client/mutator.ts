/**
 * Custom fetch mutator for the orval-generated Python API client.
 * Injects the internal API key header and enforces a request timeout.
 * Uses native fetch — no extra dependencies needed.
 *
 * SERVER-ONLY: INTERNAL_API_KEY is a server-side secret. This import guard
 * produces a build-time error if any client component tries to import the
 * generated hooks, keeping the trust boundary hard rather than soft.
 */
import 'server-only';

const PYTHON_API_URL = process.env.PYTHON_API_URL ?? 'http://localhost:8000';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? '';
const REQUEST_TIMEOUT_MS = 10_000;

export const customFetch = async <T>(
  url: string,
  options: RequestInit = {},
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${PYTHON_API_URL}${url}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Api-Key': INTERNAL_API_KEY,
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw await response
        .json()
        .catch(() => ({ message: response.statusText }));
    }

    return response.json() as Promise<T>;
  } finally {
    clearTimeout(timeoutId);
  }
};

export default customFetch;
