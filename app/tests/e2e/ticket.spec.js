import { test, expect, ticket, pick } from './fixtures.js';

/**
 * Selects the characters from a to b in a text field.
 * @param {import('@playwright/test').Locator} field
 * @param {number} a
 * @param {number} b
 */
const select = (field, a, b) => field.evaluate((el, [x, y]) => /** @type {HTMLTextAreaElement} */ (el).setSelectionRange(x, y), [a, b]);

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
  const view = page.locator('.side .md-view');
  await page.mouse.move(0, 0);
  expect(await view.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgba(0, 0, 0, 0)');
  const text = await view.evaluate((el) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft));
  const head = await page.locator('.side .sect h3', { hasText: 'Description' }).evaluate((el) => el.getBoundingClientRect().left);
  expect(Math.abs(text - head)).toBeLessThanOrEqual(1); // the text starts under its heading
});

test('the description shows Markdown, and is written with an editor bar', async ({ page }) => {
  await page.locator('.side [data-act="desc-edit"]', { hasText: 'Edit' }).click();
  const box = page.locator('.side #f-desc');
  await expect(box).toBeFocused();
  await expect(page.locator('.side .md-bar[aria-controls="f-desc"] button')).toHaveCount(10);
  await box.fill('Done when:');
  await box.press('Enter');
  await page.locator('.side [data-md="task"][data-for="f-desc"]').click(); // the bar keeps the cursor in the text
  await box.pressSequentially('the row lands');
  await box.press('Enter'); // Enter in a list starts the next item
  await box.pressSequentially('the order is kept');
  await box.press('Control+a');
  await expect(box).toHaveValue('Done when:\n- [ ] the row lands\n- [ ] the order is kept');
  await box.press('End');
  await box.press('Enter');
  await box.press('Enter'); // Enter on an empty item ends the list
  await box.pressSequentially('A ');
  await box.press('Control+b');
  await box.pressSequentially('big');
  await expect(box).toHaveValue('Done when:\n- [ ] the row lands\n- [ ] the order is kept\n\nA **big**');
  await page.locator('.side [data-act="desc-save"]').click();
  await expect(page.locator('.side #f-desc')).toHaveCount(0);
  await expect(page.locator('.side .md-view li.task')).toHaveCount(2);
  await expect(page.locator('.side .md-view strong')).toHaveText('big');
  await expect.poll(async () => (await ticket(page, 'PLN-14')).desc).toBe('Done when:\n- [ ] the row lands\n- [ ] the order is kept\n\nA **big**');
});

test('every button of the editor bar works on the selection, and a second press takes it off', async ({ page }) => {
  await page.locator('.side .md-view').click();
  const box = page.locator('.side #f-desc');
  const press = (what) => page.locator(`.side [data-md="${what}"][data-for="f-desc"]`).click();
  const cases = [
    ['heading', 'word', '## word'],
    ['bold', 'word', '**word**'],
    ['italic', 'word', '_word_'],
    ['strike', 'word', '~~word~~'],
    ['bullet', 'word', '- word'],
    ['number', 'word', '1. word'],
    ['task', 'word', '- [ ] word'],
    ['code', 'word', '`word`'],
    ['quote', 'word', '> word'],
  ];
  for (const [what, before, after] of cases) {
    await box.fill(before);
    await box.press('Control+a');
    await press(what);
    await expect(box, what).toHaveValue(after);
    await expect(box, what).toBeFocused(); // the cursor stays in the text
    const at = (await box.inputValue()).indexOf('word');
    if (what === 'bold' || what === 'italic' || what === 'strike' || what === 'code') await select(box, at, at + 4);
    else await box.press('Control+a');
    await press(what);
    await expect(box, what + ' again').toHaveValue(before);
  }
  await box.fill('see docs');
  await select(box, 4, 8);
  await press('link');
  await expect(box).toHaveValue('see [docs](https://)');
  await box.pressSequentially('example.com'); // the address part is selected, so typing replaces it
  await expect(box).toHaveValue('see [docs](example.com)');
});

test('Ctrl+B, Ctrl+I and Ctrl+K work in the text, and Ctrl+Z undoes them', async ({ page }) => {
  await page.locator('#cm').fill('one two three');
  await select(page.locator('#cm'), 0, 3);
  await page.locator('#cm').press('Control+b');
  await expect(page.locator('#cm')).toHaveValue('**one** two three');
  await select(page.locator('#cm'), 8, 11);
  await page.locator('#cm').press('Control+i');
  await expect(page.locator('#cm')).toHaveValue('**one** _two_ three');
  await select(page.locator('#cm'), 14, 19);
  await page.locator('#cm').press('Control+k');
  await expect(page.locator('#cm')).toHaveValue('**one** _two_ [three](https://)');
  await page.locator('#cm').press('Control+z');
  await expect(page.locator('#cm')).toHaveValue('**one** _two_ three');
  await page.locator('#cm').press('Control+z');
  await expect(page.locator('#cm')).toHaveValue('**one** two three');
});

test('the editor bar is one tab stop, and the arrow keys move along it', async ({ page }) => {
  const bar = page.locator('form[data-form="comment"] .md-bar');
  await expect(bar.locator('button[tabindex="0"]')).toHaveCount(1);
  const focused = () => page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement).dataset.md);
  await bar.locator('button').first().focus();
  await page.keyboard.press('ArrowRight');
  expect(await focused()).toBe('bold');
  await page.keyboard.press('End');
  expect(await focused()).toBe('quote');
  await page.keyboard.press('ArrowRight'); // past the end goes round to the start
  expect(await focused()).toBe('heading');
  await page.keyboard.press('ArrowLeft');
  expect(await focused()).toBe('quote');
  await expect(bar.locator('button[tabindex="0"]')).toHaveAttribute('data-md', 'quote'); // Tab comes back to the same button
  await page.locator('#cm').fill('x');
  await page.locator('#cm').press('Control+a');
  await page.locator('#cm').press('Shift+Tab');
  expect(await focused()).toBe('quote');
  await page.keyboard.press('Enter'); // a key press on a button works like a click
  await expect(page.locator('#cm')).toHaveValue('> x');
});

test('Escape keeps the description that was typed', async ({ page }) => {
  await page.locator('.side .md-view').click();
  await page.locator('.side #f-desc').fill('kept with **Escape**');
  await page.locator('.side #f-desc').press('Escape');
  await expect(page.locator('.side #f-desc')).toHaveCount(0);
  await expect(page.locator('.side .md-view strong')).toHaveText('Escape');
  await expect(page.locator('.side')).toHaveCount(1); // Escape in the text does not close the ticket
  await expect.poll(async () => (await ticket(page, 'PLN-14'))?.desc).toBe('kept with **Escape**');
});

test('a checkbox in the description is checked with one click, without opening the editor', async ({ page }) => {
  await page.locator('.side .md-view').click();
  await page.locator('.side #f-desc').fill('- [ ] one\n- [ ] two');
  await page.locator('.side #f-desc').press('Control+Enter');
  await page.locator('.side .md-view input[type=checkbox]').nth(1).click();
  await expect(page.locator('.side #f-desc')).toHaveCount(0);
  await expect(page.locator('.side .md-view input[type=checkbox]').nth(1)).toBeChecked();
  await expect.poll(async () => (await ticket(page, 'PLN-14')).desc).toBe('- [ ] one\n- [x] two');
});

test('Cancel drops the change, and a change is kept when another ticket opens', async ({ page }) => {
  const before = (await ticket(page, 'PLN-14'))?.desc;
  await page.locator('.side .md-view').click();
  await page.locator('.side #f-desc').fill('thrown away');
  await page.locator('.side [data-act="desc-cancel"]').click();
  await expect(page.locator('.side .md-view')).not.toContainText('thrown away');
  if (before !== undefined) expect((await ticket(page, 'PLN-14')).desc).toBe(before);
  await page.locator('.side .md-view').click();
  await page.locator('.side #f-desc').fill('kept');
  await page.locator('tr[data-row="PLN-11"] td:nth-child(3)').click();
  await expect(page.locator('.side #f-title')).toHaveValue('Store tickets as files in the repo');
  await expect.poll(async () => (await ticket(page, 'PLN-14'))?.desc).toBe('kept');
});

test('a comment is written with the editor bar and shows its Markdown', async ({ page }) => {
  await page.locator('#cm').fill('looks ');
  await page.locator('form[data-form="comment"] [data-md="code"]').click();
  await expect(page.locator('#cm')).toHaveValue('looks `code`');
  await page.locator('#cm').press('End');
  await page.locator('#cm').pressSequentially(' [docs](https://example.com/a)');
  await page.locator('#cm').press('Control+Enter');
  const last = page.locator('.comments article').last();
  await expect(last.locator('.md-body code')).toHaveText('code');
  await expect(last.locator('.md-body a')).toHaveAttribute('href', 'https://example.com/a');
});

test('Markdown in a comment cannot put HTML on the page', async ({ page }) => {
  await page.locator('#cm').fill('<img src=x onerror="document.title=1"> [x](javascript:document.title=1)');
  await page.locator('#cm').press('Control+Enter');
  const last = page.locator('.comments article').last();
  await expect(last).toContainText('<img src=x');
  await expect(last.locator('img, a')).toHaveCount(0);
  await expect(page).not.toHaveTitle('1');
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
