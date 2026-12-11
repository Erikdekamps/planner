import { test, expect, saved, ticket, pick, dragBy, days } from './fixtures.js';

const DAY = 28; // pixels per day in the Days zoom
const bar = (id) => `.g-tbar[data-id="${id}"]`;

test.beforeEach(async ({ page }) => {
  await page.locator('a[href="#timeline"]').click();
  await page.locator('.gantt').waitFor();
});

/** Makes sure the data is saved once, so a test can read "before" dates. */
async function before(page) {
  await page.locator('.seg button', { hasText: 'Days' }).click();
  return (await saved(page)).tickets;
}

test('every dated ticket and epic has a bar, and every dependency an arrow', async ({ page }) => {
  await expect(page.locator('.g-tbar')).toHaveCount(8);
  await expect(page.locator('.g-ebar')).toHaveCount(3);
  await expect(page.locator('.g-arrows > path')).toHaveCount(3);
  await expect(page.locator('.g-arrows > path.late')).toHaveCount(0);
});

test('a bar shows the ticket number and title, on it or next to it', async ({ page }) => {
  await expect(page.locator(bar('PLN-14'))).toContainText('PLN-14');
  await expect(page.locator(bar('PLN-14'))).toContainText('Drag rows between');
  await expect(page.locator('.g-out[data-out="PLN-17"]')).toHaveText('Row order resets after page reload');
});

test('moving a ticket moves everything that waits for it, and nothing else', async ({ page }) => {
  const was = await before(page);
  await dragBy(page, bar('PLN-14'), 3 * DAY);
  await expect.poll(async () => days(was['PLN-14'].start, (await ticket(page, 'PLN-14')).start)).toBe(3);
  const now = (await saved(page)).tickets;
  for (const id of ['PLN-14', 'PLN-22', 'PLN-28']) {
    expect(days(was[id].start, now[id].start), id).toBe(3);
    expect(days(was[id].due, now[id].due), id).toBe(3);
  }
  for (const id of ['PLN-17', 'PLN-11', 'PLN-26', 'PLN-9']) expect(now[id].start, id).toBe(was[id].start);
  await expect(page).toHaveTitle('Timeline · Planner');
});

test('a ticket can move back in time', async ({ page }) => {
  const was = await before(page);
  await dragBy(page, bar('PLN-22'), -2 * DAY);
  await expect.poll(async () => days(was['PLN-22'].start, (await ticket(page, 'PLN-22')).start)).toBe(-2);
  const now = (await saved(page)).tickets;
  expect(days(was['PLN-22'].start, now['PLN-22'].start)).toBe(-2);
  expect(days(was['PLN-28'].start, now['PLN-28'].start)).toBe(-2);
  expect(now['PLN-14'].start).toBe(was['PLN-14'].start);
});

test('the right edge changes only the due date, and pushes what waits', async ({ page }) => {
  const was = await before(page);
  await dragBy(page, bar('PLN-11'), 2 * DAY, { edge: true });
  await expect.poll(async () => days(was['PLN-11'].due, (await ticket(page, 'PLN-11')).due)).toBe(2);
  const now = (await saved(page)).tickets;
  expect(now['PLN-11'].start).toBe(was['PLN-11'].start);
  expect(days(was['PLN-11'].due, now['PLN-11'].due)).toBe(2);
  expect(days(was['PLN-26'].start, now['PLN-26'].start)).toBe(2);
});

test('a bar cannot be made shorter than one day', async ({ page }) => {
  await before(page);
  await dragBy(page, bar('PLN-17'), -20 * DAY, { edge: true });
  await expect.poll(async () => { const t = await ticket(page, 'PLN-17'); return t.due === t.start; }).toBe(true);
});

test('dragging an epic moves its tickets', async ({ page }) => {
  const was = await before(page);
  const epicWas = (await saved(page)).epics.find((e) => e.id === 'tv');
  await dragBy(page, '.g-ebar[data-id="tv"]', -2 * DAY);
  await expect.poll(async () => days(was['PLN-9'].start, (await ticket(page, 'PLN-9')).start)).toBe(-2);
  const s = await saved(page);
  expect(days(epicWas.start, s.epics.find((e) => e.id === 'tv').start)).toBe(-2);
  expect(days(was['PLN-9'].start, s.tickets['PLN-9'].start)).toBe(-2);
  expect(days(was['PLN-21'].start, s.tickets['PLN-21'].start)).toBe(-2);
  expect(s.tickets['PLN-14'].start).toBe(was['PLN-14'].start);
});

test('a ticket without dates gets them with one click', async ({ page }) => {
  await expect(page.locator('[data-act="g-add"]')).toHaveCount(2);
  await page.locator('[data-act="g-add"]').first().click();
  await expect(page.locator('.g-tbar')).toHaveCount(9);
});

test('Depends on links two tickets and moves the later one clear', async ({ page }) => {
  await page.locator('.g-ticket[data-gt="PLN-17"] .g-name').click({ button: 'right' });
  await pick(page, 'Depends on');
  await pick(page, 'PLN-9 ');
  await expect(page.locator('.g-arrows > path')).toHaveCount(4);
  const s = await saved(page);
  expect(s.tickets['PLN-9'].links).toContainEqual({ rel: 'blocks', id: 'PLN-17' });
  expect(s.tickets['PLN-17'].start > s.tickets['PLN-9'].due).toBe(true);
  await expect(page.locator('.g-arrows > path')).toHaveCount(4);
});

test('a loop of dependencies is refused', async ({ page }) => {
  await page.locator('.g-ticket[data-gt="PLN-14"] .g-name').click({ button: 'right' });
  await pick(page, 'Depends on');
  await pick(page, 'PLN-28 ');
  await expect(page.locator('.toast')).toContainText('already comes after');
  await expect(page.locator('.g-arrows > path')).toHaveCount(3);
});

test('a ticket that starts too early gets a red arrow', async ({ page }) => {
  await before(page);
  await dragBy(page, bar('PLN-28'), -8 * DAY);
  await expect(page.locator('.g-arrows > path.late')).toHaveCount(1);
});

test('status, priority and assignee change in the row, without opening the ticket', async ({ page }) => {
  const row = page.locator('.g-ticket[data-gt="PLN-17"]');
  await row.locator('.chip-btn').click();
  await pick(page, 'Done');
  await row.locator('[data-act="prio-menu"]').click();
  await pick(page, 'High');
  await row.locator('[data-act="assign-menu"]').click();
  await pick(page, 'Mara');
  await expect.poll(() => ticket(page, 'PLN-17')).toMatchObject({ status: 'done', priority: 'High', assignee: 'mara' });
  await expect(page.locator('.side')).toHaveCount(0);
  await expect(page.locator(bar('PLN-17'))).toHaveClass(/g-done/);
});

test('a click on a row or a bar opens the ticket in the sidebar', async ({ page }) => {
  await page.locator('.g-ticket[data-gt="PLN-14"] .g-name').click();
  await expect(page.locator('.side #f-title')).toHaveValue('Drag rows between Backlog and Board');
  await page.locator('[data-act="close-side"]').click();
  await page.locator(bar('PLN-17')).click();
  await expect(page.locator('.side #f-title')).toHaveValue('Row order resets after page reload');
});

test('one button collapses all epics, then expands them again', async ({ page }) => {
  const all = page.locator('[data-act="g-all"]');
  await expect(all).toHaveAttribute('aria-label', 'Collapse all');
  await all.click();
  await expect(page.locator('.g-tbar')).toHaveCount(0);
  await expect(all).toHaveAttribute('aria-label', 'Expand all');
  await all.click();
  await expect(page.locator('.g-tbar')).toHaveCount(8);
});

test('one epic folds on its own', async ({ page }) => {
  await page.locator('.g-epic').first().click();
  await expect(page.locator('.g-tbar')).toHaveCount(4);
  await expect(page.locator('[data-act="g-all"]')).toHaveAttribute('aria-label', 'Expand all');
});

test('Weeks zoom makes the bars narrower', async ({ page }) => {
  const wide = (await page.locator(bar('PLN-14')).boundingBox()).width;
  await page.locator('.seg button', { hasText: 'Weeks' }).click();
  await expect.poll(async () => (await page.locator(bar('PLN-14')).boundingBox()).width).toBeLessThan(wide / 2);
  expect((await saved(page)).ui.zoom).toBe('weeks');
});
