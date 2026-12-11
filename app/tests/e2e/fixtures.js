/**
 * What every app test starts with: the Electron app, freshly started, and its window.
 *
 *   import { test, expect, saved } from './fixtures.js';
 *   test('…', async ({ page }) => { … });
 *
 * - Each test gets its own profile folder, so saved data never leaks between tests.
 * - The app reads the ticket files of tests/e2e/repo.
 * - Any error the page throws fails the test.
 */
import { test as base, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// resolve() drops the slash at the end. On Windows a path that ends in a backslash breaks the command line the app is started with.
const APP = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const REPO = resolve(fileURLToPath(new URL('./repo', import.meta.url)));
// A font that cannot load (no network in the tests) is not a fault of the app.
const HARMLESS = /fonts\.(googleapis|gstatic)\.com|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_TUNNEL|ERR_PROXY|net::ERR_/;

/**
 * Starts the app with an empty profile. A test that needs the app started in another way calls this itself, and closes the app after.
 * @param {import('@playwright/test').TestInfo} testInfo
 * @param {Record<string, string>} [env] extra settings for this start
 */
export function launch(testInfo, env = {}) {
  const args = [APP, `--user-data-dir=${testInfo.outputPath('profile')}`];
  // A Linux test machine has no sandbox helper set up for Electron.
  if (process.platform === 'linux') args.push('--no-sandbox');
  return electron.launch({ args, env: { ...process.env, PLANNER_REPO: REPO, ...env } });
}

/**
 * @typedef {import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions & { app: import('@playwright/test').ElectronApplication }} AppFixtures
 * @typedef {import('@playwright/test').PlaywrightWorkerArgs & import('@playwright/test').PlaywrightWorkerOptions} WorkerFixtures
 */
/** @type {import('@playwright/test').TestType<AppFixtures, WorkerFixtures>} */
export const test = /** @type {any} */ (base).extend({
  /** The running app. */
  // eslint-disable-next-line no-empty-pattern
  app: async ({}, use, testInfo) => {
    const app = await launch(testInfo);
    await use(app);
    await app.close();
  },
  /** The app's window, with the first screen drawn. */
  page: async ({ app }, use) => {
    const page = await app.firstWindow();
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !HARMLESS.test(msg.text())) errors.push(msg.text());
    });
    await page.locator('.top').waitFor();
    await use(page);
    expect(errors, 'the page threw an error').toEqual([]);
  },
});

export { expect };

/** The data the screens saved. */
export async function saved(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('planner-mockup-v2')));
}

/** One saved ticket. Nothing when the app has not saved yet, so a test can wait for it with expect.poll. */
export async function ticket(page, id) {
  return (await saved(page))?.tickets[id];
}

/** Opens the menu under the user icon and goes to Settings. */
export async function openSettings(page) {
  await page.locator('#user-btn').click();
  await page.locator('.menu button', { hasText: 'Settings' }).click();
  await page.locator('.set-row').first().waitFor();
}

/** Picks an item from the menu that is open. */
export async function pick(page, name) {
  await page.locator('.menu button', { hasText: name }).click();
}

// Scrolls an element to the middle of the window, clear of the top bar that stays in place.
const toMiddle = (el) => el.scrollIntoView({ block: 'center', inline: 'nearest' });

/**
 * Drags one element onto another with real, slow mouse moves.
 * A drag in the app is a real drag on the screen. One jump of the mouse is sometimes missed on Windows; many small moves are not.
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} source
 * @param {import('@playwright/test').Locator} target
 * @param {{ x: number, y: number }} [at] where on the target to drop, from its top left; its middle when left out
 */
export async function dragOnto(page, source, target, at) {
  await source.evaluate(toMiddle);
  const from = await source.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 6, from.y + from.height / 2 + 6, { steps: 3 });
  // Only now look for the target: on a small screen the page may have to scroll to show it.
  await target.evaluate(toMiddle);
  const to = await target.boundingBox();
  const x = to.x + (at ? at.x : to.width / 2);
  const y = to.y + (at ? at.y : to.height / 2);
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.move(x, y + 1, { steps: 2 }); // one more move on the target, so it knows the mouse is over it
  await page.mouse.up();
}

/** Drags with real mouse moves, by a number of pixels, from the middle or the right edge of an element. */
export async function dragBy(page, selector, dx, { edge = false } = {}) {
  // On a small screen a bar can sit outside the part of the timeline that shows; a mouse cannot grab it there.
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = await page.locator(selector).boundingBox();
  const x = box.x + (edge ? box.width - 3 : box.width / 2);
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y);
  await page.mouse.move(x + dx, y);
  await page.mouse.up();
}

/** Days from one YYYY-MM-DD date to another. */
export function days(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
