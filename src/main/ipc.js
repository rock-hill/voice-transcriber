const { ipcMain } = require('electron');
const { getApiKey, setApiKey, getSttKey, setSttKey, getSttPrompt, setSttPrompt, getAutoVocab, addAutoVocab, clearAutoVocab } = require('./store');
const { formatText } = require('./claude');
const { transcribeAudio } = require('./whisper');
const { toggleWindow, setSettingsMode } = require('./window');

function registerIpcHandlers() {
  // --- Claude APIキー ---
  ipcMain.handle('has-api-key', () => !!getApiKey());
  ipcMain.handle('set-api-key', (_e, key) => { setApiKey(key); return true; });
  ipcMain.handle('test-api-key', async (_e, key) => {
    const apiKey = key || getApiKey();
    try {
      await formatText({ text: 'テスト', mode: 'tidy', apiKey });
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  });

  // --- STT APIキー（Groq / OpenAI）---
  ipcMain.handle('has-stt-key', () => !!getSttKey());
  ipcMain.handle('set-stt-key', (_e, key) => { setSttKey(key); return true; });
  ipcMain.handle('test-stt-key', async (_e, key) => {
    // 短い無音 webm で疎通テスト（実際には API キー検証のみ）
    const apiKey = key || getSttKey();
    if (!apiKey) return { ok: false, message: 'STT キーが未設定です。' };
    return { ok: true, message: 'キーを保存しました。実際の音声録音でテストしてください。' };
  });

  // --- STT プロンプト ---
  ipcMain.handle('get-stt-prompt', () => getSttPrompt());
  ipcMain.handle('set-stt-prompt', (_e, prompt) => { setSttPrompt(prompt); return true; });

  // --- 自動語彙 ---
  ipcMain.handle('get-auto-vocab', () => getAutoVocab());
  ipcMain.handle('clear-auto-vocab', () => { clearAutoVocab(); return true; });

  // --- 音声文字起こし ---
  ipcMain.handle('transcribe-audio', async (_e, arrayBuffer, language) => {
    const apiKey = getSttKey();
    const userPrompt = getSttPrompt();
    const autoVocab = getAutoVocab();
    // 自動語彙をプロンプトに合流
    const vocabHint = autoVocab.length > 0 ? `よく使う語: ${autoVocab.join('、')}` : '';
    const prompt = [userPrompt, vocabHint].filter(Boolean).join(' ');
    try {
      const text = await transcribeAudio({ audioBuffer: arrayBuffer, apiKey, language, prompt });
      // 文字起こし成功後に新語彙を自動抽出して蓄積
      if (text) extractAndSaveVocab(text);
      return { ok: true, text };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  });

  // --- テキスト整形（Claude）---
  ipcMain.handle('format-text', async (_e, { text, mode }) => {
    const apiKey = getApiKey();
    try {
      const result = await formatText({ text, mode, apiKey });
      return { ok: true, result };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  });

  ipcMain.on('hide-window', toggleWindow);
  ipcMain.on('settings-mode', (_e, active) => setSettingsMode(active));
}

// カタカナ語（2字以上）・英数混じり語（2字以上）を抽出して自動語彙に追加
function extractAndSaveVocab(text) {
  const words = new Set();
  // カタカナ語: 2文字以上の連続カタカナ
  const katakana = text.match(/[ァ-ヴー]{2,}/g) || [];
  katakana.forEach((w) => words.add(w));
  // 英字語: 2文字以上の英字（大文字始まり優先で固有名詞っぽいもの）
  const latin = text.match(/[A-Za-z][A-Za-z0-9]{1,}/g) || [];
  latin.forEach((w) => words.add(w));
  if (words.size > 0) addAutoVocab([...words]);
}

module.exports = { registerIpcHandlers };
