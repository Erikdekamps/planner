/**
 * Mockup tests: the clickable mockup in ../mockups, in a normal browser.
 *
 *   npm run test:mockup
 *
 * The mockup keeps its own copy of the screens. These few tests make sure that copy still works,
 * so it cannot quietly fall apart while the app moves on. They need Chromium: run `npx playwright install chromium` once,
 * or set PLANNER_CHROMIUM to a Chrome or Chromium that is already on the computer.
 */
import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;

export default defineConfig({
  testDir: 'tests/mockup',
  testMatch: '**/*.spec.js',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  failOnFlakyTests: CI, // a test that only passes on its second try is a broken test
  timeout: 30_000,
  outputDir: 'test-results/mockup',
  reporter: CI ? [['github'], ['list']] : [['list']],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1360, height: 900 },
    trace: 'on-first-retry',
    launchOptions: process.env.PLANNER_CHROMIUM ? { executablePath: process.env.PLANNER_CHROMIUM } : {},
  },
});
