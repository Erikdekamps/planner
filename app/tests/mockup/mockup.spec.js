/**
 * The mockup in a browser: the main screens open, and the ticket panel works as in the app.
 * Each test gets a fresh browser, so the mockup starts with its demo data.
 */
import { test as base, expect } from '@playwright/test';

const MOCKUP = new URL('../../../mockups/index.html', import.meta.url).href;

/** The mockup, open on the backlog. Any error the page throws fails the test. */
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    await page.goto(MOCKUP);
    await page.locator('.top').waitFor();
    await use(page);
    expect(errors, 'the page threw an error').toEqual([]);
  },
});

/** The saved data of one ticket. */
const ticket = (page, id) => page.evaluate((x) => JSON.parse(localStorage.getItem('planner-mockup-v2') || 'null')?.tickets[x], id);

test('the backlog, the board view, the timeline and settings open', async ({ page }) => {
  await expect(page).toHaveTitle('Backlog · Planner');
  await expect(page.locator('.panel-head h2')).toHaveText(['Board', 'Backlog']);
  await page.locator('a[href="#board"]').click();
  await expect(page.locator('.lanes')).toBeVisible();
  await expect(page).toHaveTitle('Board · Planner');
  await page.locator('a[href="#timeline"]').click();
  await expect(page.locator('.gantt')).toBeVisible();
  await expect(page).toHaveTitle('Timeline · Planner');
  await page.locator('#user-btn').click();
  await page.locator('.menu button', { hasText: 'Settings' }).click();
  await expect(page).toHaveTitle('Settings · Planner');
});

test('a row opens the ticket in the sidebar, and Escape closes it', async ({ page }) => {
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await expect(page.locator('.side #f-title')).toHaveValue('Drag rows between Backlog and Board');
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toHaveCount(0);
});

test('the description is written with the editor bar, shows Markdown, and its checkboxes click', async ({ page }) => {
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await page.locator('.side [data-act="desc-edit"]', { hasText: 'Edit' }).click();
  const box = page.locator('.side #f-desc');
  await box.fill('');
  await page.locator('.side [data-md="task"][data-for="f-desc"]').click();
  await box.pressSequentially('first');
  await box.press('Enter');
  await box.pressSequentially('second');
  await box.press('Control+Enter');
  await expect(page.locator('.side .md-view li.task')).toHaveCount(2);
  await page.locator('.side .md-view input[type=checkbox]').first().click();
  await expect.poll(async () => (await ticket(page, 'PLN-14'))?.desc).toBe('- [x] first\n- [ ] second');
  await page.reload(); // the open ticket and its description are both kept
  await expect(page.locator('.side .md-view input[type=checkbox]').first()).toBeChecked();
});

test('a comment shows Markdown, and HTML in it is never run', async ({ page }) => {
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await page.locator('#cm').fill('**bold** <img src=x onerror="document.title=1">');
  await page.locator('#cm').press('Control+Enter');
  const last = page.locator('.comments article').last();
  await expect(last.locator('.md-body strong')).toHaveText('bold');
  await expect(last).toContainText('<img src=x');
  await expect(last.locator('img')).toHaveCount(0);
  await expect(page).not.toHaveTitle('1');
});

test('the edge of the ticket panel drags to make it wider', async ({ page }) => {
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  const start = (await page.locator('.side').boundingBox()).width;
  const g = await page.locator('.side-grip').boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + 200);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2 - 100, g.y + 200, { steps: 4 });
  await page.mouse.up();
  expect(Math.round((await page.locator('.side').boundingBox()).width)).toBe(Math.round(start) + 100);
});
