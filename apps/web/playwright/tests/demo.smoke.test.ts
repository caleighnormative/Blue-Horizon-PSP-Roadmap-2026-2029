import { test, expect } from '@playwright/test';
import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';

import 'dotenv/config';

test('Should be able to access authenticated route, add a post, and delete it', async ({
  page,
}) => {
  await setupClerkTestingToken({ page });

  await page.goto('/');

  if (
    process.env.E2E_CLERK_TEST_USER_USERNAME &&
    process.env.E2E_CLERK_TEST_USER_PASSWORD
  ) {
    await clerk.signIn({
      page,
      signInParams: {
        strategy: 'password',
        identifier: process.env.E2E_CLERK_TEST_USER_USERNAME,
        password: process.env.E2E_CLERK_TEST_USER_PASSWORD,
      },
    });
  } else {
    throw new Error(
      'E2E_CLERK_TEST_USER_USERNAME and E2E_CLERK_TEST_USER_PASSWORD must be set',
    );
  }

  await page.goto('/demo');

  await page.getByRole('link', { name: 'Posts demo' }).click();

  // Count initial posts
  const initialPostCount = await page
    .getByRole('link', { name: 'View / Debug' })
    .count();

  await page.getByRole('button', { name: 'New' }).click();
  await page.getByRole('textbox', { name: 'URL' }).click();
  await page
    .getByRole('textbox', { name: 'URL' })
    .fill('https://www.normative.com/');

  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByRole('link', { name: 'View / Debug' }).first().click();

  // Handle the confirmation dialog
  page.on('dialog', async (dialog) => {
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toBe('Are you sure you want to delete this post?');
    await dialog.accept();
  });

  await page.getByRole('button', { name: 'Delete' }).click();

  // Verify we're back to the original post count
  await expect(page.getByRole('link', { name: 'View / Debug' })).toHaveCount(
    initialPostCount,
  );

  // If there were no initial posts, verify the empty state message
  if (initialPostCount === 0) {
    await expect(
      page.getByText('Nothing to see here yet, add a post to get started.'),
    ).toBeVisible();
  }
});
