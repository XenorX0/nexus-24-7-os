const { app, BrowserWindow } = require('electron');
const path = require('path');
let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1024, minHeight: 680,
    backgroundColor: '#000000', titleBarStyle: 'hiddenInset', autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
}
app.whenReady().then(createWindow);
