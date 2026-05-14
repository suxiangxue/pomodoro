const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const statsPath = path.join(__dirname, 'data', 'stats.json');

function ensureStatsFile() {
  if (!fs.existsSync(statsPath)) {
    fs.writeFileSync(statsPath, JSON.stringify({}), 'utf-8');
  }
}

function readStats() {
  ensureStatsFile();
  try {
    return JSON.parse(fs.readFileSync(statsPath, 'utf-8'));
  } catch {
    return {};
  }
}

function writeStats(stats) {
  ensureStatsFile();
  fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2), 'utf-8');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 380,
    height: 520,
    resizable: true,
    alwaysOnTop: true,
    title: '番茄钟',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

ipcMain.handle('get-stats', () => readStats());
ipcMain.handle('save-stats', (_event, stats) => {
  writeStats(stats);
  return true;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
