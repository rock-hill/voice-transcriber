const { BrowserWindow, screen } = require('electron');
const path = require('path');
const { getWindowBounds, setWindowBounds } = require('./store');

let win = null;

function createWindow() {
  const preload = path.join(__dirname, '../preload/preload.js');

  win = new BrowserWindow({
    width: 380,
    height: 260,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    fullscreenable: false,
    hasShadow: true,
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  win.loadFile(path.join(__dirname, '../renderer/index.html'));

  win.on('moved', () => {
    setWindowBounds(win.getBounds());
  });

  win.on('closed', () => {
    win = null;
  });

  return win;
}

function toggleWindow() {
  if (!win) return;

  if (win.isVisible()) {
    win.hide();
    return;
  }

  const saved = getWindowBounds();
  if (saved) {
    win.setPosition(saved.x, saved.y);
  } else {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    const { workArea } = display;
    const [w, h] = win.getSize();
    const x = Math.round(workArea.x + (workArea.width - w) / 2);
    const y = Math.round(workArea.y + workArea.height * 0.15);
    win.setPosition(x, y);
  }

  win.show();
  win.focus();
}

function getWindow() {
  return win;
}

// 設定画面表示時はウィンドウを縦に拡張する
function setSettingsMode(active) {
  if (!win) return;
  const [w] = win.getSize();
  win.setSize(w, active ? 440 : 260, true);
}

module.exports = { createWindow, toggleWindow, getWindow, setSettingsMode };
