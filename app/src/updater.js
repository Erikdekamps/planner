/**
 * Keeps the installed Windows app up to date.
 *
 * At start, and every few hours after, the app asks GitHub for the newest release of the repo.
 * A newer version is downloaded in the background. It is installed when the app closes,
 * or at once when the person presses "Restart and update".
 *
 * Only the installed Windows app does this. `npm start` and the tests never ask GitHub.
 * In a test, PLANNER_FAKE_UPDATE=9.9.9 pretends that version 9.9.9 was downloaded, so the note on the screen can be checked.
 */
import { app, BrowserWindow, ipcMain } from 'electron';
import { EventEmitter } from 'node:events';
import electronUpdater from 'electron-updater';

const EVERY = 6 * 60 * 60 * 1000; // six hours

/**
 * Stands in for the real updater in a test: "downloads" at once and installs nothing.
 * @param {string} version
 * @returns {any}
 */
function fakeUpdater(version) {
  const fake = /** @type {any} */ (new EventEmitter());
  fake.checkForUpdates = async () => { fake.emit('update-downloaded', { version }); };
  fake.quitAndInstall = () => { /** @type {any} */ (globalThis).plannerInstalled = version; };
  return fake;
}

/** Starts the checks. Call it once, when the app is ready. */
export function startUpdates() {
  /** @type {string | null} The version that is downloaded and waits to be installed. */
  let ready = null;
  /** @type {any} */
  let updater = null;

  ipcMain.handle('planner:update-ready', () => ready);
  ipcMain.handle('planner:install-update', () => {
    if (!ready || !updater) return false;
    updater.quitAndInstall(true, true); // no installer screens, and start the app again after
    return true;
  });

  const fake = !app.isPackaged && process.env.PLANNER_FAKE_UPDATE;
  if (fake) updater = fakeUpdater(fake);
  else if (app.isPackaged && process.platform === 'win32') updater = electronUpdater.autoUpdater;
  if (!updater) return;

  updater.on('update-downloaded', (/** @type {{ version: string }} */ info) => {
    ready = info.version;
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('planner:update-ready', ready);
  });
  // No network, or GitHub is down: not a problem, the next check tries again.
  updater.on('error', (/** @type {Error} */ err) => console.error(`Update check failed: ${err.message}`));
  const check = () => updater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, EVERY).unref();
}
