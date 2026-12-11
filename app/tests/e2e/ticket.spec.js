import { test, expect, ticket, pick } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await page.locator('.side').waitFor();
});

test('a long title wraps onto more lines, so none of it is cut off', async ({ page }) => {
  const cut = () => page.locator('.side #f-title').evaluate((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
  expect(await cut()).toBe(false);
  await page.locator('#f-title').fill('A very long title that will never fit on one single line of the ticket side panel. '.repeat(3).trim());
  expect(await cut()).toBe(false);
  const box = await page.locator('#f-title').boundingBox();
  expect(box.height).toBeGreaterThan(40); // more than one line
});

test('the description is plain text with no box around it until you point at it', async ({ page }) => {
  const border = () => page.locator('.side #f-desc').evaluate((el) => getComputedStyle(el).borderTopColor);
  await page.mouse.move(0, 0);
  expect(await border()).toBe('rgba(0, 0, 0, 0)');
  const text = await page.locator('.side #f-desc').evaluate((el) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft));
  const head = await page.locator('.side label[for="f-desc"]').evaluate((el) => el.getBoundingClientRect().left);
  expect(Math.abs(text - head)).toBeLessThanOrEqual(1); // the text starts under its heading
});

test('the edge of the ticket panel drags to make it wider or narrower, and the width is kept', async ({ page }) => {
  test.skip(page.viewportSize() === null && (await page.evaluate(() => window.innerWidth)) < 1100, 'the panel has no room to grow on a small screen');
  const width = async () => Math.round((await page.locator('.side').boundingBox()).width);
  const drag = async (dx) => {
    const g = await page.locator('.side-grip').boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + 200);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2 + dx, g.y + 200, { steps: 4 });
    await page.mouse.up();
  };
  const start = await width();
  await drag(-100);
  expect(await width()).toBe(start + 100);
  await page.locator('tr[data-row="PLN-11"] td:nth-child(3)').click(); // another ticket keeps the width
  await expect(page.locator('.side #f-title')).toHaveValue('Store tickets as files in the repo');
  expect(await width()).toBe(start + 100);
  await drag(2000); // it stops at a smallest width
  expect(await width()).toBe(320);
  await page.locator('.side-grip').focus(); // the arrow keys do the same
  await page.keyboard.press('ArrowLeft');
  expect(await width()).toBe(344);
  await page.locator('.side-grip').dblclick(); // a double-click puts it back
  expect(await width()).toBe(start);
});

test('the details show one field per row, with the status inside', async ({ page }) => {
  await expect(page.locator('.side .details .status-btn')).toHaveCount(1);
  await expect(page.locator('.side .status-btn')).toHaveCount(1);
  const a = await page.locator('#f-assignee').boundingBox();
  const b = await page.locator('#f-reporter').boundingBox();
  expect(b.y).toBeGreaterThan(a.y + a.height - 1); // under each other, not side by side
});

test('the details line up: every label starts at the same place, and so does every value', async ({ page }) => {
  const lefts = (selector) => page.locator(selector).evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().left)))]);
  expect(await lefts('.side .grid2 > .field > :first-child')).toHaveLength(1);
  expect(await lefts('.side .grid2 > .field > :last-child')).toHaveLength(1);
  const labels = await page.locator('.side .grid2 > .field > :first-child').allTextContents();
  expect(labels).toEqual(['Status', 'Priority', 'Assignee', 'Reporter', 'Story point estimate', 'Parent epic', 'Labels', 'Lives in', 'Start date', 'Due date', 'Branch']);
});

test('the fields that you type or pick in are all the same width', async ({ page }) => {
  const widths = await page.locator('.side .grid2 .in').evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().width)))]);
  expect(widths).toHaveLength(1);
});

test('the details fold shut and open again, and stay that way for the next ticket', async ({ page }) => {
  const head = page.locator('.side [data-act="details-toggle"]');
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  await head.click();
  await expect(page.locator('.side .grid2')).toHaveCount(0);
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.side .details')).toContainText('In progress'); // the status still shows when shut
  await page.locator('tr[data-row="PLN-11"] td:nth-child(3)').click();
  await expect(page.locator('.side #f-title')).toHaveValue('Store tickets as files in the repo');
  await expect(page.locator('.side .grid2')).toHaveCount(0);
  await page.locator('.side [data-act="details-toggle"]').click();
  await expect(page.locator('.side .grid2')).toHaveCount(1);
});

test('status, priority and type change from the ticket', async ({ page }) => {
  await page.locator('.side .status-btn').click();
  await pick(page, 'Done');
  await page.locator('#f-priority').click();
  await pick(page, 'Low');
  await page.locator('.side .type-btn').click();
  await pick(page, 'Bug');
  await expect.poll(() => ticket(page, 'PLN-14')).toMatchObject({ status: 'done', priority: 'Low', type: 'Bug' });
});

test('title, points, epic and dates can be changed', async ({ page }) => {
  await page.locator('#f-title').fill('A new title');
  await page.locator('#f-title').press('Enter');
  await page.locator('#f-points').fill('13');
  await page.locator('#f-points').press('Enter');
  await page.locator('#f-epic').selectOption('rl');
  await expect.poll(() => ticket(page, 'PLN-14')).toMatchObject({ title: 'A new title', points: 13, epic: 'rl' });
  await expect(page.locator('tr[data-row="PLN-14"]')).toContainText('A new title');
});

test('story points cannot go below zero', async ({ page }) => {
  await page.locator('#f-points').fill('-4');
  await page.locator('#f-points').press('Enter');
  await expect.poll(async () => (await ticket(page, 'PLN-14')).points).toBe(0);
});

test('a sub-task is added, gets the next number, and can change status and go', async ({ page }) => {
  await page.locator('#new-sub').fill('Write tests');
  await page.locator('#new-sub').press('Enter');
  await expect(page.locator('#new-sub')).toBeFocused();
  let subs = (await ticket(page, 'PLN-14')).subs;
  expect(subs.at(-1)).toMatchObject({ id: 'PLN-29', title: 'Write tests', status: 'todo' });
  await page.locator('[data-act="sub-status"][data-id="PLN-29"]').click();
  await pick(page, 'Done');
  await expect(page.locator('.side')).toContainText('2 of 3 done');
  await page.locator('[data-act="sub-del"][data-id="PLN-29"]').click();
  subs = (await ticket(page, 'PLN-14')).subs;
  expect(subs.map((s) => s.id)).toEqual(['PLN-15', 'PLN-16']);
});

test('a comment is sent with Ctrl+Enter, and your own comment can be deleted', async ({ page }) => {
  await page.locator('#cm').fill('Looks good');
  await page.locator('#cm').press('Control+Enter');
  await expect(page.locator('.comments article')).toHaveCount(5);
  await expect(page.locator('.comments article').last()).toContainText('Looks good');
  await expect(page.locator('#cm')).toHaveValue('');
  await page.locator('[data-act="comment-del"]').click();
  await expect(page.locator('.comments article')).toHaveCount(4);
});

test('an empty comment is not sent', async ({ page }) => {
  await page.locator('form[data-form="comment"] button[type=submit]').click();
  await expect(page.locator('.comments article')).toHaveCount(4);
});

test('Reply starts the comment with the name', async ({ page }) => {
  await page.locator('[data-act="comment-reply"]').first().click();
  await expect(page.locator('#cm')).toHaveValue('@Jonas ');
  await expect(page.locator('#cm')).toBeFocused();
});

test('a comment being typed survives a change elsewhere on the ticket', async ({ page }) => {
  await page.locator('#cm').fill('half a thought');
  await page.locator('.side .status-btn').click();
  await pick(page, 'Done');
  await expect(page.locator('#cm')).toHaveValue('half a thought');
});

test('History lists what changed, newest first', async ({ page }) => {
  await page.locator('#f-priority').click();
  await pick(page, 'Low');
  await page.locator('.tab', { hasText: 'History' }).click();
  await expect(page.locator('.hist > div').first()).toContainText('changed Priority from High to Low');
});

test('a linked ticket opens when its number is clicked, and a link can be removed', async ({ page }) => {
  await page.locator('.side [data-act="open"][data-id="PLN-22"]').click();
  await expect(page.locator('.side #f-title')).toHaveValue('Sort cards up and down inside a column');
  await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
  await page.locator('[data-act="link-del"]').click();
  await expect.poll(async () => (await ticket(page, 'PLN-14')).links).toEqual([]);
});

test('Open full screen shows the ticket on its own page', async ({ page }) => {
  await page.locator('.side a', { hasText: 'Open full screen' }).click();
  await expect(page.locator('.main.detail #f-title')).toHaveValue('Drag rows between Backlog and Board');
  await expect(page).toHaveTitle(/PLN-14/);
});

test('Delete ticket removes it and closes the sidebar', async ({ page }) => {
  await page.locator('.side [data-act="ticket-del"]').click();
  await expect(page.locator('.side')).toHaveCount(0);
  await expect(page.locator('tr[data-row="PLN-14"]')).toHaveCount(0);
});
