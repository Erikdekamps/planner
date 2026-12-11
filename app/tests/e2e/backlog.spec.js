import { test, expect, saved, ticket, pick, dragOnto } from './fixtures.js';

const row = (id) => `tr[data-row="${id}"]`;

test('a click on a row opens the ticket in the sidebar, Escape closes it', async ({ page }) => {
  await page.locator(`${row('PLN-14')} td:nth-child(3)`).click();
  await expect(page.locator('.side #f-title')).toHaveValue('Drag rows between Backlog and Board');
  await expect(page.locator(row('PLN-14'))).toHaveClass(/sel/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toHaveCount(0);
});

test('status, priority, assignee and points change in the row, without opening the ticket', async ({ page }) => {
  await page.locator(`${row('PLN-23')} .chip-btn`).click();
  await pick(page, 'In review');
  await page.locator(`${row('PLN-23')} [data-act="prio-menu"]`).click();
  await pick(page, 'High');
  await page.locator(`${row('PLN-23')} [data-act="assign-menu"]`).click();
  await pick(page, 'Mara');
  await page.locator(`${row('PLN-23')} .pts`).fill('8');
  await page.locator(`${row('PLN-23')} .pts`).press('Enter');
  await expect.poll(() => ticket(page, 'PLN-23')).toMatchObject({ status: 'rev', priority: 'High', assignee: 'mara', points: 8 });
  await expect(page.locator('.side')).toHaveCount(0);
});

test('priority shows as an icon only', async ({ page }) => {
  const cell = page.locator(`${row('PLN-21')} td:nth-child(5)`);
  const words = await cell.evaluate((td) => { const copy = /** @type {HTMLElement} */ (td.cloneNode(true)); copy.querySelectorAll('svg').forEach((svg) => svg.remove()); return copy.textContent.trim(); });
  expect(words).toBe('');
  await expect(cell.locator('svg.pi')).toHaveAttribute('aria-label', 'Priority: High');
});

test('the type changes with a click on its icon', async ({ page }) => {
  await page.locator(`${row('PLN-23')} .type-btn`).click();
  await pick(page, 'Bug');
  await expect.poll(async () => (await ticket(page, 'PLN-23')).type).toBe('Bug');
  await expect(page.locator(`${row('PLN-23')} td:first-child`)).toContainText('Bug');
});

test('the C key opens the popup, and the new ticket lands at the bottom of the backlog', async ({ page }) => {
  await page.keyboard.press('c');
  await page.locator('#c-title').fill('From the popup');
  await page.locator('#c-title').press('Enter');
  await expect(page.locator('.dialog')).toHaveCount(0);
  const s = await saved(page);
  const last = s.backlog.at(-1);
  expect(s.tickets[last]).toMatchObject({ id: 'PLN-29', title: 'From the popup', where: 'backlog', status: 'todo' });
  await expect(page.locator('tr[data-list="backlog"]').last()).toContainText('From the popup');
});

test('the details in the popup have the editor bar, and keep their Markdown', async ({ page }) => {
  await page.keyboard.press('c');
  await page.locator('#c-title').fill('With details');
  await page.locator('#c-desc').fill('step');
  await page.locator('#c-desc').press('Control+a');
  await page.locator('.dialog [data-md="number"]').click();
  await expect(page.locator('#c-desc')).toHaveValue('1. step');
  await page.locator('.dialog button[type=submit]').click();
  await expect(page.locator('.dialog')).toHaveCount(0);
  expect((await saved(page)).tickets['PLN-29'].desc).toBe('1. step');
});

test('the Create button opens the same popup, and Escape closes it without a ticket', async ({ page }) => {
  await page.locator('[data-act="open-create"]').click();
  await expect(page.locator('.dialog h1')).toHaveText('Create ticket');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('.dialog')).toHaveCount(0);
  await expect(page.locator('tr[data-row]')).toHaveCount(10);
});

test('a ticket can be created inline under the Board, and the field stays ready for the next one', async ({ page }) => {
  await page.locator('[data-drop-list="board"] [data-act="inline-open"]').click();
  await page.locator('#in-title').fill('Inline one');
  await page.locator('#in-title').press('Enter');
  await expect(page.locator('#in-title')).toBeFocused();
  await expect(page.locator('#in-title')).toHaveValue('');
  const s = await saved(page);
  expect(s.tickets[s.board.at(-1)]).toMatchObject({ title: 'Inline one', where: 'board' });
});

test('the right-click menu moves a ticket to the Board', async ({ page }) => {
  await page.locator(`${row('PLN-21')} td:nth-child(3)`).click({ button: 'right' });
  await pick(page, 'Move');
  await pick(page, 'Board');
  await expect.poll(async () => (await saved(page)).board).toContain('PLN-21');
  await expect(page.locator('tr[data-list="board"]').last()).toContainText('Right-click menu');
});

test('the right-click menu deletes a ticket', async ({ page }) => {
  await page.locator(`${row('PLN-25')} td:nth-child(3)`).click({ button: 'right' });
  await pick(page, 'Delete');
  await expect(page.locator(row('PLN-25'))).toHaveCount(0);
  await expect.poll(async () => (await saved(page)).tickets['PLN-25']).toBeUndefined();
});

test('a row drags from the Backlog into the Board, above the row it is dropped on', async ({ page }) => {
  await dragOnto(page, page.locator(`${row('PLN-22')} td:nth-child(3)`), page.locator(`${row('PLN-11')} td:nth-child(3)`), { x: 20, y: 4 });
  await expect(page.locator('tr[data-list="board"][data-row="PLN-22"]')).toHaveCount(1);
  const { board, tickets } = await saved(page);
  expect(board.indexOf('PLN-22')).toBe(board.indexOf('PLN-11') - 1);
  expect(tickets['PLN-22'].where).toBe('board');
});

test('a row drags up and down inside its own list', async ({ page }) => {
  await dragOnto(page, page.locator(`${row('PLN-21')} td:nth-child(3)`), page.locator(`${row('PLN-23')} td:nth-child(3)`), { x: 20, y: 38 });
  await expect(page.locator('tr[data-list="backlog"]').nth(2)).toHaveAttribute('data-row', 'PLN-21');
  expect((await saved(page)).backlog.slice(0, 3)).toEqual(['PLN-22', 'PLN-23', 'PLN-21']);
});

test('a row dropped on an epic joins that epic', async ({ page }) => {
  await dragOnto(page, page.locator(`${row('PLN-25')} td:nth-child(3)`), page.locator('.epic', { hasText: 'Ticket view' }));
  await expect.poll(async () => (await ticket(page, 'PLN-25'))?.epic).toBe('tv');
  await expect(page.locator('tr[data-row="PLN-25"] .tag')).toHaveText('Ticket view');
});

test('a click on an epic shows only its tickets', async ({ page }) => {
  await page.locator('.epic', { hasText: 'Repo link' }).click();
  await expect(page.locator('tr[data-row]')).toHaveCount(2);
  await page.locator('.epic', { hasText: 'All tickets' }).click();
  await expect(page.locator('tr[data-row]')).toHaveCount(10);
});

test('the E key hides and shows the epics', async ({ page }) => {
  await page.keyboard.press('e');
  await expect(page.locator('.epics')).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(page.locator('.epics')).toHaveCount(1);
});

test('search filters while typing and keeps the cursor in the field', async ({ page }) => {
  await page.locator('#q').pressSequentially('commits');
  await expect(page.locator('tr[data-row]')).toHaveCount(1);
  await expect(page.locator('#q')).toBeFocused();
  await expect(page.locator('#q')).toHaveValue('commits');
});

test('the Board shows its story points as to do, in progress and done', async ({ page }) => {
  await expect(page.locator('[data-drop-list="board"] .pill')).toHaveText(['3', '13', '5']);
  await page.locator(`${row('PLN-17')} .chip-btn`).click();
  await pick(page, 'Done');
  await expect(page.locator('[data-drop-list="board"] .pill')).toHaveText(['0', '13', '8']);
});
