const { app, BrowserWindow, shell, Menu, ipcMain, dialog, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const records = require('./records');
const updater = require('./updater');

// fixed folder, so records survive a change of product name
const home = process.env.VERTTEX_DATA || path.join(app.getPath('appData'), 'VERTTEX');
app.setPath('userData', home);
// bring records across from the program's earlier name
const earlier = path.join(process.env.VERTTEX_OLD || app.getPath('appData'), 'MERIDIAN', 'records.json');
if (!fs.existsSync(path.join(home, 'records.json')) && fs.existsSync(earlier)) { fs.mkdirSync(home, { recursive: true }); fs.copyFileSync(earlier, path.join(home, 'records.json')); }
const single = app.requestSingleInstanceLock();
if (!single) app.quit();

let win, current = { hash: '' }, prompted = '';
const bundled = path.join(__dirname, 'app');
const file = () => path.join(app.getPath('userData'), 'records.json');
const folder = () => process.env.VERTTEX_DATA ? path.join(process.env.VERTTEX_DATA, 'backups') : path.join(app.getPath('documents'), 'VERTTEX backups');

function openPage() { current = updater.pickPage(app.getPath('userData'), bundled); win.loadFile(current.file); }
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 700, minHeight: 600, backgroundColor: '#ffffff', title: 'VERTTEX',
    icon: path.join(bundled, 'icons', 'icon-256.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  Menu.setApplicationMenu(null);
  win.maximize();
  openPage();
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (/^https?:/i.test(url)) { e.preventDefault(); shell.openExternal(url); } });
}
ipcMain.handle('records:load', () => records.load(file(), path.join(bundled, 'starter.json'), folder()));
ipcMain.handle('records:save', (e, data) => records.save(file(), folder(), data));
ipcMain.handle('records:restore', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a VERTTEX backup', defaultPath: folder(), filters: [{ name: 'VERTTEX backup', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return { canceled: true };
  try { return { data: records.parse(r.filePaths[0]) }; } catch (err) { return { error: true }; }
});
ipcMain.handle('app:xlsx', () => pathToFileURL(path.join(bundled, 'lib', 'xlsx.full.min.js')).href);
async function runUpdateCheck() {
  if (!win || win.isDestroyed()) return;
  const res = await updater.checkForUpdate((u) => net.fetch(u), app.getPath('userData'), bundled, current.hash);
  if (!res.updated || res.hash === prompted || win.isDestroyed()) return;
  prompted = res.hash;
  const r = await dialog.showMessageBox(win, {
    type: 'info', buttons: ['Reload now', 'Later'], defaultId: 0, cancelId: 1, title: 'VERTTEX update',
    message: 'A new version of VERTTEX has been downloaded.',
    detail: 'Your records are saved and will still be here. Choose Later to keep working; the new version opens next time you start the app.'
  });
  if (r.response === 0 && !win.isDestroyed()) openPage();
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
if (single) app.whenReady().then(() => { createWindow(); setTimeout(runUpdateCheck, 4000); setInterval(runUpdateCheck, 30 * 60 * 1000); });
app.on('window-all-closed', () => app.quit());
