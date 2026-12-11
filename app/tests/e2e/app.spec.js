import { test, expect, REPO, openSettings, launch } from './fixtures.js';

test('the app opens one window with the backlog', async ({ app, page }) => {
  expect(app.windows()).toHaveLength(1);
  await expect(page).toHaveTitle('Backlog · Planner');
  await expect(page.locator('.panel-head h2')).toHaveText(['Board', 'Backlog']);
});

test('the screens cannot reach Node or the file system', async ({ page }) => {
  const reach = await page.evaluate(() => ({ require: typeof require, process: typeof process, keys: Object.keys(window.planner).sort() }));
  expect(reach).toEqual({ require: 'undefined', process: 'undefined', keys: ['installUpdate', 'onUpdateReady', 'pickRepo', 'readRepo', 'updateReady', 'version'] });
});

test('the app knows its version', async ({ app, page }) => {
  const version = await page.evaluate(() => window.planner.version());
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(version).toBe(await app.evaluate(({ app: a }) => a.getVersion()));
});

test('the ticket files of the repo are read, and a broken one is reported', async ({ page }) => {
  const got = await page.evaluate(() => window.planner.readRepo());
  expect(got.repo).toBe(REPO);
  expect(got.config.prefix).toBe('PLN');
  expect(got.tickets.map((t) => t.data.id)).toEqual(['PLN-1', 'PLN-2']);
  expect(got.tickets[0].body).toContain('As a planner user');
  expect(got.epics.map((e) => e.data.id)).toEqual(['drag-and-drop']);
  expect(got.problems).toHaveLength(1);
  expect(got.problems[0].file).toBe('tickets/PLN-3.md');
  expect(got.problems[0].message).toContain('priority');
});

test('Settings shows what was found in the repo', async ({ page }) => {
  await openSettings(page);
  await expect(page.locator('#repo-info')).toContainText('2 ticket files, 1 epic, 1 file with a problem');
  await expect(page.locator('#repo-problems li')).toHaveText(/tickets\/PLN-3\.md: "priority" is urgent/);
});

test('a link to the web does not open inside the app', async ({ app, page }) => {
  await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://example.com/'; a.target = '_blank'; a.textContent = 'out'; a.id = 'out'; document.body.append(a); });
  // The app would hand the link to the system browser; in the test that call is caught instead.
  await app.evaluate(({ shell }) => { shell.openExternal = async (url) => { globalThis.opened = url; }; });
  await page.locator('#out').click();
  await expect.poll(() => app.evaluate(() => globalThis.opened)).toBe('https://example.com/');
  expect(app.windows()).toHaveLength(1);
});

test('without a new version there is no update note', async ({ page }) => {
  expect(await page.evaluate(() => window.planner.updateReady())).toBeNull();
  await expect(page.locator('#update-note')).toHaveCount(0);
});

test('a downloaded version shows a note, and "Restart and update" installs it', async ({}, testInfo) => { // eslint-disable-line no-empty-pattern
  const app = await launch(testInfo, { PLANNER_FAKE_UPDATE: '9.9.9' });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('#update-note')).toContainText('Planner 9.9.9 is ready');
    await page.locator('#update-now').click();
    await expect.poll(() => app.evaluate(() => /** @type {any} */ (globalThis).plannerInstalled)).toBe('9.9.9');
  } finally {
    await app.close();
  }
});

test('"Later" hides the update note', async ({}, testInfo) => { // eslint-disable-line no-empty-pattern
  const app = await launch(testInfo, { PLANNER_FAKE_UPDATE: '9.9.9' });
  try {
    const page = await app.firstWindow();
    await page.locator('#update-later').click();
    await expect(page.locator('#update-note')).toHaveCount(0);
    expect(await app.evaluate(() => /** @type {any} */ (globalThis).plannerInstalled)).toBeUndefined();
  } finally {
    await app.close();
  }
});
