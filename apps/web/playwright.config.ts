import { PlaywrightTestConfig, devices } from '@playwright/test';

const opts = {
  // launch headless on CI, in browser locally
  headless: !!process.env.CI || !!process.env.PLAYWRIGHT_HEADLESS,
  // collectCoverage: !!process.env.PLAYWRIGHT_HEADLESS
};
const config: PlaywrightTestConfig = {
  testDir: './playwright/tests',
  timeout: 30000,
  outputDir: './playwright/test-results',
  // 'github' for GitHub Actions CI to generate annotations, plus a concise 'dot'
  // default 'list' when running locally
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    headless: opts.headless,
    video: 'on',
  },
  retries: process.env.CI ? 3 : 0,
  webServer: {
    command: process.env.CI ? 'pnpm run start' : 'pnpm run dev',
    reuseExistingServer: true,
    port: 3000,
  },
  projects: [
    {
      name: 'setup clerk',
      testDir: './playwright',
      testMatch: 'clerk.setup.ts',
    },
    {
      name: 'tests',
      testDir: './playwright/tests',
      dependencies: ['setup clerk'],
    },
  ],
};

export default config;
