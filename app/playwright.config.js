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
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  failOnFlakyTests: CI, // a test that only passes on its second try is a broken test
  // One app at a time. A drag in the app is a real drag on the screen, and two apps dragging at once get in each other's way.
  workers: 1,
  timeout: 30_000,
  outputDir: 'test-results',
  reporter: CI
    ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'reports/e2e' }]]
    : [['list'], ['html', { open: 'never', outputFolder: 'reports/e2e' }]],
  use: { trace: 'on-first-retry' },
});
