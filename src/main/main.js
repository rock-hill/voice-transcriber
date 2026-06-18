const { app, session } = require('electron');
const { createWindow, toggleWindow } = require('./window');
const { registerShortcut, unregisterShortcut } = require('./shortcut');
const { registerIpcHandlers } = require('./ipc');

// 単一インスタンス
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  toggleWindow();
});

app.whenReady().then(() => {
  // Dock を非表示（常駐補助ツール）
  if (app.dock) app.dock.hide();

  // マイク許可
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media') {
      callback(true);
    } else {
      callback(false);
    }
  });

  registerIpcHandlers();
  createWindow();
  registerShortcut();

  // 初回は窓を表示しておく
  toggleWindow();
});

app.on('will-quit', () => {
  unregisterShortcut();
});

// macOS: 全窓閉じてもアプリは終了しない
app.on('window-all-closed', () => {});
