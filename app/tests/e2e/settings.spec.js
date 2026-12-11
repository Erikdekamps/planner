import { test, expect, saved, pick } from './fixtures.js';

const names = (page) => page.locator('.set-row input').evaluateAll((inputs) => inputs.map((i) => /** @type {HTMLInputElement} */ (i).value));

test.beforeEach(async ({ page }) => {
  await page.locator('a[href="#settings"]').click();
  await page.locator('.set-row').first().waitFor();
});

test('a column is added, renamed and moved', async ({ page }) => {
  await page.locator('[data-act="col-add"]').click();
  await expect(page.locator('.set-row')).toHaveCount(5);
  await page.locator('.set-row').nth(4).locator('input').fill('Testing');
  await page.keyboard.press('Enter');
  await page.locator('.set-row').nth(4).locator('[aria-label="Move column up"]').click();
  expect(await names(page)).toEqual(['To do', 'In progress', 'In review', 'Testing', 'Done']);
  await page.locator('a[href="#board"]').click();
  await expect(page.locator('.lane-heads span')).toHaveText(['To do', 'In progress', 'In review', 'Testing', 'Done']);
});

test('the first column cannot move up and the last cannot move down', async ({ page }) => {
  await expect(page.locator('.set-row').first().locator('[aria-label="Move column up"]')).toBeDisabled();
  await expect(page.locator('.set-row').last().locator('[aria-label="Move column down"]')).toBeDisabled();
});

test('deleting a column moves its tickets to the first column', async ({ page }) => {
  await page.locator('.set-row').nth(2).locator('[data-act="col-del"]').click();
  await expect(page.locator('.set-row')).toHaveCount(3);
  const s = await saved(page);
  expect(s.columns.map((c) => c.id)).toEqual(['todo', 'prog', 'done']);
  expect(s.tickets['PLN-11'].status).toBe('todo');
  expect(s.tickets['PLN-11'].subs.find((x) => x.id === 'PLN-13').status).toBe('todo');
});

test('"Counts as" decides where the story points are counted', async ({ page }) => {
  await page.locator('.set-row').nth(2).locator('select').selectOption('done');
  await page.locator('a[href="#backlog"]').click();
  await expect(page.locator('[data-drop-list="board"] .pill')).toHaveText(['3', '5', '13']);
});

test('tickets open in a popup when that is chosen, on every screen', async ({ page }) => {
  await page.locator('[data-act="open-mode"][data-mode="popup"]').click();
  await page.locator('a[href="#backlog"]').click();
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await expect(page.locator('#t-overlay .two.pop .col-side .details .status-btn')).toHaveCount(1);
  await expect(page.locator('.side')).toHaveCount(0);
  await page.locator('#t-overlay .status-btn').click();
  await pick(page, 'Done');
  await expect(page.locator('#t-overlay')).toHaveCount(1); // still open after a change
  await page.keyboard.press('Escape');
  await expect(page.locator('#t-overlay')).toHaveCount(0);

  await page.locator('a[href="#board"]').click();
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  await page.locator('[data-card] > span').first().click();
  await expect(page.locator('#t-overlay .dialog')).toHaveCount(1);
  await page.mouse.click(5, 300); // outside the popup
  await expect(page.locator('#t-overlay')).toHaveCount(0);

  await page.locator('a[href="#timeline"]').click();
  await page.locator('.g-ticket .g-name').first().click();
  await expect(page.locator('#t-overlay .dialog')).toHaveCount(1);
});

test('the C and E keys do nothing while a ticket popup is open', async ({ page }) => {
  await page.locator('[data-act="open-mode"][data-mode="popup"]').click();
  await page.locator('a[href="#backlog"]').click();
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await page.locator('#t-overlay h3').first().click(); // focus leaves the fields
  await page.keyboard.press('c');
  await page.keyboard.press('e');
  await expect(page.locator('[data-form="create"]')).toHaveCount(0);
  await expect(page.locator('.epics')).toHaveCount(1);
});

test('comments show newest first when that is chosen', async ({ page }) => {
  await page.locator('[data-act="set"][data-val="newest"]').click();
  await page.locator('a[href="#backlog"]').click();
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await expect(page.locator('.comments article').first()).toContainText('Fixed in 7be03d1');
  await page.locator('#cm').fill('The newest');
  await page.locator('#cm').press('Control+Enter');
  await expect(page.locator('.comments article').first()).toContainText('The newest');
});

test('everything is still there after the app reloads', async ({ page }) => {
  await page.locator('[data-act="col-add"]').click();
  await page.locator('[data-act="open-mode"][data-mode="popup"]').click();
  await page.reload();
  await page.locator('a[href="#settings"]').click();
  await expect(page.locator('.set-row')).toHaveCount(5);
  await expect(page.locator('[data-act="open-mode"][data-mode="popup"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Reset demo data puts everything back', async ({ page }) => {
  await page.locator('[data-act="col-add"]').click();
  await page.locator('[data-act="reset"]').click();
  await expect(page.locator('.set-row')).toHaveCount(4);
  await expect(page.locator('.toast')).toHaveText('Demo data is back');
  expect(Object.keys((await saved(page)).tickets)).toHaveLength(10);
});
