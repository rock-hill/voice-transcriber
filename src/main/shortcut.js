const { globalShortcut, Notification } = require('electron');
const { toggleWindow } = require('./window');

const SHORTCUT = 'CommandOrControl+Shift+Space';

function registerShortcut() {
  const ok = globalShortcut.register(SHORTCUT, toggleWindow);
  if (!ok) {
    new Notification({
      title: 'Voice Transcriber',
      body: `ショートカット ${SHORTCUT} の登録に失敗しました。他のアプリが使用中の可能性があります。`,
    }).show();
  }
}

function unregisterShortcut() {
  globalShortcut.unregisterAll();
}

module.exports = { registerShortcut, unregisterShortcut };
