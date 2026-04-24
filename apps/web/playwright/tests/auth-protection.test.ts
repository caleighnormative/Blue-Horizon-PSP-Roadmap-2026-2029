/**
 * Auth-protection smoke tests — run without signing in to verify that
 * Clerk middleware blocks protected routes for unauthenticated visitors.
 *
 * These tests deliberately do NOT call setupClerkTestingToken / clerk.signIn
 * so the browser is always in an anonymous state.
 */
import { test, expect } from '@playwright/test';

test.describe('Unauthenticated route protection', () => {
  test('home page is publicly accessible', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL('/');
  });

  test('/admin redirects an unauthenticated visitor', async ({ page }) => {
    await page.goto('/admin');
    // Clerk middleware redirects to sign-in — URL must no longer be /admin
    await expect(page).not.toHaveURL(/localhost:\d+\/admin$/);
  });

  test('/demo redirects an unauthenticated visitor', async ({ page }) => {
    await page.goto('/demo');
    await expect(page).not.toHaveURL(/localhost:\d+\/demo$/);
  });

  test('/demo/posts redirects an unauthenticated visitor', async ({ page }) => {
    await page.goto('/demo/posts');
    await expect(page).not.toHaveURL(/localhost:\d+\/demo\/posts$/);
  });

  test('/demo/documents redirects an unauthenticated visitor', async ({
    page,
  }) => {
    await page.goto('/demo/documents');
    await expect(page).not.toHaveURL(/localhost:\d+\/demo\/documents$/);
  });

  test('404 page renders for unknown routes', async ({ page }) => {
    const response = await page.goto('/this-route-absolutely-does-not-exist');
    expect(response?.status()).toBe(404);
  });
});
