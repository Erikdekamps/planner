/**
 * Starts the built app (what `npm run build` made in dist/) and checks that its first screen shows.
 * The release workflow runs this before it publishes an installer: a build that does not start is never published.
 *
 *   npm run build && npm run test:built
 */
import { _electron as electron } from '@playwright/test';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../../dist', import.meta.url));

/** The program inside the unpacked build for this computer. */
function builtApp() {
  if (process.platform === 'win32') return join(DIST, 'win-unpacked', 'Planner.exe');
  if (process.platform === 'linux') return join(DIST, 'linux-unpacked', 'planner');
  const mac = readdirSync(DIST).find((name) => name.startsWith('mac'));
  return join(DIST, mac || 'mac', 'Planner.app', 'Contents', 'MacOS', 'Planner');
}

const exe = builtApp();
if (!existsSync(exe)) {
  console.error(`No built app at ${exe}. Run "npm run build" first.`);
  process.exit(1);
}

// Without this file the installed app does not know where to look for a newer version.
const updateFile = process.platform === 'darwin' ? join(exe, '..', '..', 'Resources', 'app-update.yml') : join(exe, '..', 'resources', 'app-update.yml');
if (!existsSync(updateFile)) {
  console.error(`No ${updateFile}. The app could not update itself.`);
  process.exit(1);
}

const profile = mkdtempSync(join(tmpdir(), 'planner-built-'));
const args = [`--user-data-dir=${profile}`];
if (process.platform === 'linux') args.push('--no-sandbox');
const app = await electron.launch({ executablePath: exe, args });
try {
  const page = await app.firstWindow();
  await page.locator('.top').waitFor({ timeout: 30_000 });
  const title = await page.title();
  const version = await page.evaluate(() => window.planner.version());
  const packaged = await app.evaluate(({ app: a }) => a.isPackaged);
  if (title !== 'Backlog · Planner' || !packaged) throw new Error(`unexpected start: title "${title}", packaged ${packaged}`);
  console.log(`The built app starts: Planner ${version}`);
} finally {
  await app.close();
  rmSync(profile, { recursive: true, force: true });
}
