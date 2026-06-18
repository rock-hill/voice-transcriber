const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Claude APIキー
  hasApiKey: () => ipcRenderer.invoke('has-api-key'),
  setApiKey: (key) => ipcRenderer.invoke('set-api-key', key),
  testApiKey: (key) => ipcRenderer.invoke('test-api-key', key),

  // STT APIキー（Groq / OpenAI Whisper）
  hasSttKey: () => ipcRenderer.invoke('has-stt-key'),
  setSttKey: (key) => ipcRenderer.invoke('set-stt-key', key),
  testSttKey: (key) => ipcRenderer.invoke('test-stt-key', key),

  // STT プロンプト（固有名詞・専門用語ヒント）
  getSttPrompt: () => ipcRenderer.invoke('get-stt-prompt'),
  setSttPrompt: (prompt) => ipcRenderer.invoke('set-stt-prompt', prompt),

  // 自動学習語彙
  getAutoVocab: () => ipcRenderer.invoke('get-auto-vocab'),
  clearAutoVocab: () => ipcRenderer.invoke('clear-auto-vocab'),

  // 音声文字起こし
  transcribeAudio: (arrayBuffer, lang) => ipcRenderer.invoke('transcribe-audio', arrayBuffer, lang),

  // テキスト整形（Claude）
  formatText: (text, mode) => ipcRenderer.invoke('format-text', { text, mode }),

  // ウィンドウ制御
  hideWindow: () => ipcRenderer.send('hide-window'),
  settingsMode: (active) => ipcRenderer.send('settings-mode', active),
});
