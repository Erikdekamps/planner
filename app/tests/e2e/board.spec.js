import { test, expect, saved, ticket, pick, dragOnto } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.locator('a[href="#board"]').click();
  await page.locator('.lanes').waitFor();
});

test('swimlanes: one row per ticket with sub-tasks, and one for the rest', async ({ page }) => {
  await expect(page.locator('.lane-fold')).toHaveText([/PLN-14/, /PLN-11/, /Tickets without sub-tasks/]);
  await expect(page.locator('.cell[data-lane="PLN-11"] [data-subcard]')).toHaveCount(3);
  await expect(page.locator('.lane-head').first()).toContainText('1 of 2 sub-tasks done');
});

test('a sub-task drags to another column of its own row', async ({ page }) => {
  await dragOnto(page, page.locator('[data-subcard="PLN-18"]'), page.locator('.cell[data-lane="PLN-11"][data-col="done"]'));
  await expect(page.locator('.cell[data-lane="PLN-11"][data-col="done"] [data-subcard="PLN-18"]')).toHaveCount(1);
  const sub = (await ticket(page, 'PLN-11')).subs.find((s) => s.id === 'PLN-18');
  expect(sub.status).toBe('done');
  await expect(page.locator('.lane-head').nth(1)).toContainText('2 of 3 sub-tasks done');
});

test('a sub-task cannot be dropped in the row of another ticket', async ({ page }) => {
  await dragOnto(page, page.locator('[data-subcard="PLN-18"]'), page.locator('.cell[data-lane="PLN-14"][data-col="done"]'));
  await expect(page.locator('.cell[data-lane="PLN-11"][data-col="todo"] [data-subcard="PLN-18"]')).toHaveCount(1);
});

test('a row folds and opens with a click on its title', async ({ page }) => {
  await page.locator('.lane-fold').first().click();
  await expect(page.locator('.cell[data-lane="PLN-14"]')).toHaveCount(0);
  await expect(page.locator('.lane-fold').first()).toHaveAttribute('aria-expanded', 'false');
  await page.locator('.lane-fold').first().click();
  await expect(page.locator('.cell[data-lane="PLN-14"]')).toHaveCount(4);
});

test('status, priority, points and assignee change on the row title', async ({ page }) => {
  const head = page.locator('.lane-head').first();
  await head.locator('.chip-btn').click();
  await pick(page, 'In review');
  await head.locator('[data-act="prio-menu"]').click();
  await pick(page, 'Low');
  await head.locator('[data-act="assign-menu"]').click();
  await pick(page, 'Lin');
  await head.locator('.pts').fill('2');
  await head.locator('.pts').press('Enter');
  await expect.poll(() => ticket(page, 'PLN-14')).toMatchObject({ status: 'rev', priority: 'Low', assignee: 'lin', points: 2 });
});

test('columns: a card dragged to another column changes status', async ({ page }) => {
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  await dragOnto(page, page.locator('[data-card="PLN-17"]'), page.locator('.col[data-col="rev"] h2'));
  await expect.poll(async () => (await ticket(page, 'PLN-17')).status).toBe('rev');
  await expect(page.locator('.col[data-col="rev"] [data-card]')).toHaveCount(2);
});

test('columns: cards sort up and down inside a column', async ({ page }) => {
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  await dragOnto(page, page.locator('[data-card="PLN-17"]'), page.locator('.col[data-col="prog"] h2'));
  await expect(page.locator('.col[data-col="prog"] [data-card]')).toHaveCount(2);
  await dragOnto(page, page.locator('[data-card="PLN-17"]'), page.locator('[data-card="PLN-14"]'), { x: 30, y: 4 });
  const order = () => page.locator('.col[data-col="prog"] [data-card]').evaluateAll((cards) => cards.map((c) => /** @type {HTMLElement} */ (c).dataset.card));
  await expect.poll(order).toEqual(['PLN-17', 'PLN-14']);
});

test('columns: priority, points and assignee change on the card, and the card does not open', async ({ page }) => {
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  const card = page.locator('[data-card="PLN-9"]');
  await card.locator('[data-act="assign-menu"]').click();
  await pick(page, 'Jonas');
  await card.locator('[data-act="prio-menu"]').click();
  await pick(page, 'High');
  await card.locator('.pts').fill('2');
  await card.locator('.pts').press('Enter');
  await expect.poll(() => ticket(page, 'PLN-9')).toMatchObject({ assignee: 'jonas', priority: 'High', points: 2 });
  await expect(page.locator('.side')).toHaveCount(0);
});

test('a click on a card opens the ticket in the sidebar, on the board', async ({ page }) => {
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  await page.locator('[data-card="PLN-9"] > span').first().click();
  await expect(page.locator('.side #f-title')).toHaveValue('Ticket split view on the right');
  await expect(page).toHaveTitle('Board · Planner');
});

test('the layout choice is remembered', async ({ page }) => {
  await page.locator('.seg button', { hasText: 'Columns' }).click();
  await expect(page.locator('.cols')).toHaveCount(1);
  await expect.poll(async () => (await saved(page)).ui.lanes).toBe(false);
  await page.reload();
  await expect(page.locator('.cols')).toHaveCount(1);
});

test('an empty board says how to fill it', async ({ page }) => {
  await page.locator('a[href="#backlog"]').click();
  for (const id of ['PLN-14', 'PLN-11', 'PLN-17', 'PLN-9']) {
    await page.locator(`tr[data-row="${id}"] td:nth-child(3)`).click({ button: 'right' });
    await pick(page, 'Move');
    await pick(page, 'Bottom of backlog');
  }
  await page.locator('a[href="#board"]').click();
  await expect(page.locator('.empty')).toContainText('The Board is empty');
});
