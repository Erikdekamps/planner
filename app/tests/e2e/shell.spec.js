import { test, expect, saved, pick, openSettings } from './fixtures.js';

/** The background colour of the page, as [r, g, b]. */
const background = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
const isDark = ([r, g, b]) => r + g + b < 200;
const isLight = ([r, g, b]) => r + g + b > 600;

test('Settings sits in the menu under the user icon, not in the top bar', async ({ page }) => {
  await expect(page.locator('.top a', { hasText: 'Settings' })).toHaveCount(0);
  await page.locator('#user-btn').click();
  await expect(page.locator('.menu button')).toHaveText([/Settings/, /Light/, /Dark/, /Same as the computer/]);
  await pick(page, 'Settings');
  await expect(page).toHaveTitle('Settings · Planner');
});

test('the user menu closes with Escape and with a click elsewhere', async ({ page }) => {
  await page.locator('#user-btn').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toHaveCount(0);
  await page.locator('#user-btn').click();
  await page.locator('.panel-head h2').first().click();
  await expect(page.locator('.menu')).toHaveCount(0);
});

test('the user icon is a real button with a name', async ({ page }) => {
  await expect(page.locator('#user-btn')).toHaveAttribute('aria-haspopup', 'true');
  await expect(page.locator('#user-btn')).toHaveAttribute('aria-label', /menu/i);
});

test('Dark turns the whole app dark, and Light turns it back', async ({ page }) => {
  await page.locator('#user-btn').click();
  await pick(page, 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(async () => isDark(await background(page))).toBe(true);
  await page.locator('#user-btn').click();
  await pick(page, 'Light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(async () => isLight(await background(page))).toBe(true);
});

test('the theme is remembered after a reload, and is dark from the first paint', async ({ page }) => {
  await page.locator('#user-btn').click();
  await pick(page, 'Dark');
  await expect.poll(async () => (await saved(page)).settings.theme).toBe('dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(isDark(await background(page))).toBe(true);
});

test('"Same as the computer" follows the computer, and is the choice at the start', async ({ page }) => {
  await page.locator('#user-btn').click();
  await expect(page.locator('.menu button.on')).toHaveText(/Same as the computer/);
  await page.keyboard.press('Escape');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(async () => isDark(await background(page))).toBe(true);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(async () => isLight(await background(page))).toBe(true);
});

test('Light stays light on a dark computer', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.locator('#user-btn').click();
  await pick(page, 'Light');
  await expect.poll(async () => isLight(await background(page))).toBe(true);
});

test('the theme can also be set on the Settings page', async ({ page }) => {
  await openSettings(page);
  await page.locator('[data-act="set"][data-key="theme"][data-val="dark"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-act="set"][data-key="theme"][data-val="dark"]')).toHaveAttribute('aria-pressed', 'true');
});

/** Contrast between two colours, by the WCAG formula. */
function contrast(a, b) {
  const lum = (c) => { const [r, g, bl] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The text and background colour of every element that shows text of its own. */
const colours = (page) => page.evaluate(() => {
  const rgb = (text) => text.match(/[\d.]+/g).map(Number);
  const solidBackground = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const c = rgb(getComputedStyle(node).backgroundColor);
      if (c.length === 3 || c[3] === 1) return c.slice(0, 3);
      if (c[3] > 0) return null; // see-through colour: skip, it cannot be judged from here
    }
    return [255, 255, 255];
  };
  const out = [];
  for (const el of document.querySelectorAll('#app *')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const box = el.getBoundingClientRect();
    if (!own || !box.width || !box.height || getComputedStyle(el).opacity !== '1' || el.closest('.dragging, [disabled]')) continue;
    const bg = solidBackground(el);
    if (bg) out.push({ text: el.textContent.trim().slice(0, 30), fg: rgb(getComputedStyle(el).color).slice(0, 3), bg });
  }
  return out;
});

for (const theme of ['Light', 'Dark']) {
  for (const screen of ['backlog', 'board', 'timeline', 'settings']) {
    test(`${theme}: every text on the ${screen} screen can be read`, async ({ page }) => {
      await page.locator('#user-btn').click();
      await pick(page, theme);
      if (screen === 'settings') await openSettings(page);
      else if (screen !== 'backlog') await page.locator(`a[href="#${screen}"]`).click();
      if (screen === 'backlog') await page.locator('tr[data-row="PLN-14"] td:nth-child(3)').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
      const weak = (await colours(page)).filter((c) => contrast(c.fg, c.bg) < 4.5).map((c) => `${c.text}: ${contrast(c.fg, c.bg).toFixed(2)}`);
      expect(weak).toEqual([]);
    });
  }
}
