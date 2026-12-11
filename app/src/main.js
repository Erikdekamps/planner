/**
 * The Electron main process: one window that shows the screens in src/renderer,
 * and the few things the screens may ask the computer to do (see src/preload.cjs).
 */
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { fileURLToPath } from 'node:url';
import { readPlanner } from './core/store.js';
import { startUpdates } from './updater.js';

const PRELOAD = fileURLToPath(new URL('./preload.cjs', import.meta.url));
const PAGE = fileURLToPath(new URL('./renderer/index.html', import.meta.url));

// The repo whose .planner folder is read. PLANNER_REPO sets it at start; the tests use that.
let repo = process.env.PLANNER_REPO || null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'Planner',
    backgroundColor: '#F3F4F7',
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.removeMenu();
  // A link to the web opens in the person's own browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
  win.loadFile(PAGE);
  return win;
}

ipcMain.handle('planner:version', () => app.getVersion());

ipcMain.handle('planner:pick-repo', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const picked = await dialog.showOpenDialog(win, { title: 'Choose a repository folder', properties: ['openDirectory'] });
  if (picked.canceled || !picked.filePaths.length) return null;
  repo = picked.filePaths[0];
  return repo;
});

ipcMain.handle('planner:read-repo', async () => {
  if (!repo) return null;
  const { config, tickets, epics, problems } = await readPlanner(repo);
  return { repo, config, tickets, epics, problems };
});

app.whenReady().then(() => {
  createWindow();
  startUpdates();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
