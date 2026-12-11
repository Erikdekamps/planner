/**
 * The only door between the screens and the computer.
 * The screens get these few functions and nothing else: no Node, no file system.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('planner', {
  /** The app's version, from package.json. */
  version: () => ipcRenderer.invoke('planner:version'),
  /** Lets the person pick a repo folder. Gives the folder back, or null when they cancel. */
  pickRepo: () => ipcRenderer.invoke('planner:pick-repo'),
  /** Reads the .planner folder of the chosen repo. Gives null when no repo is chosen. */
  readRepo: () => ipcRenderer.invoke('planner:read-repo'),
  /** The version that is downloaded and waits to be installed. Gives null when there is none. */
  updateReady: () => ipcRenderer.invoke('planner:update-ready'),
  /** Calls back with the version when a new one has been downloaded. */
  onUpdateReady: (callback) => { ipcRenderer.on('planner:update-ready', (_event, version) => callback(version)); },
  /** Closes the app, installs the downloaded version and starts the app again. */
  installUpdate: () => ipcRenderer.invoke('planner:install-update'),
});
