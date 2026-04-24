/**
 * Vitest auto-mock for the orval customFetch mutator.
 *
 * The real mutator uses `import 'server-only'`, which throws at import time in
 * the Vitest (Node) test environment. This mock is automatically picked up by
 * Vitest when a test (or the module under test) imports from
 * `~/lib/api-client/mutator` — no explicit `vi.mock(...)` call is required.
 *
 * Usage in tests:
 *   import { customFetch } from '~/lib/api-client/mutator';
 *   // customFetch is already a vi.fn() — call .mockResolvedValue() on it:
 *   (customFetch as ReturnType<typeof vi.fn>).mockResolvedValue({ id: '123' });
 */
import { vi } from 'vitest';

export const customFetch = vi.fn();
export default customFetch;
