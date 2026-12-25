import { defineConfig, devices } from '@playwright/test';

// The specs create accounts and data, so they only run against a throwaway database.
if (!process.env.LIFEOS_E2E_ISOLATED) {
  throw new Error(
    'Run the browser tests with "npm run test:e2e", which creates a temporary database for them.',
  );
}

const port = 3100;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: {
    baseURL: `http://localhost:${port}`,
    // New accounts take the browser's time zone, and the specs run on a fixed clock.
    timezoneId: 'Asia/Colombo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.LIFEOS_E2E_BROWSER_CHANNEL === 'chrome' ? 'chrome' : undefined,
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
