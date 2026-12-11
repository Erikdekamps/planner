/**
 * App tests: the real Electron app, used the way a person uses it.
 *
 *   npm run test:e2e
 *
 * Every test starts its own copy of the app with an empty profile, so no test sees another one's data.
 * On Linux the app needs a display: run it under xvfb-run when there is no screen (CI does).
 */
import { defineConfig } from '@playwright/test';

const CI = !!process.env.CI;

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  failOnFlakyTests: CI, // a test that only passes on its second try is a broken test
  // One at a time on GitHub: two copies of the app starting at the same moment can fail to start there (spawn ETXTBSY).
  workers: CI ? 1 : undefined,
  timeout: 30_000,
  outputDir: 'test-results',
  reporter: CI
    ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'reports/e2e' }]]
    : [['list'], ['html', { open: 'never', outputFolder: 'reports/e2e' }]],
  use: { trace: 'on-first-retry' },
});
