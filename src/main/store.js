const { safeStorage } = require('electron');
const Store = require('electron-store');

const store = new Store();

function encryptKey(key) {
  if (!key) return null;
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(key).toString('base64');
  }
  return key;
}

function decryptKey(stored) {
  if (!stored) return null;
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(stored, 'base64'));
    }
    return stored;
  } catch {
    return null;
  }
}

// Claude APIキー
function getApiKey() { return decryptKey(store.get('apiKey')); }
function setApiKey(key) {
  if (!key) { store.delete('apiKey'); return; }
  store.set('apiKey', encryptKey(key));
}

// STT APIキー（Groq または OpenAI）
function getSttKey() { return decryptKey(store.get('sttKey')); }
function setSttKey(key) {
  if (!key) { store.delete('sttKey'); return; }
  store.set('sttKey', encryptKey(key));
}

// STT プロンプト（固有名詞・専門用語のヒント）
function getSttPrompt() { return store.get('sttPrompt', ''); }
function setSttPrompt(prompt) { store.set('sttPrompt', prompt || ''); }

// 自動学習語彙（文字起こし結果から自動抽出）
function getAutoVocab() { return store.get('autoVocab', []); }
function addAutoVocab(words) {
  const current = new Set(store.get('autoVocab', []));
  words.forEach((w) => current.add(w));
  // 最大200語まで保持（古いものから削除）
  const list = [...current];
  if (list.length > 200) list.splice(0, list.length - 200);
  store.set('autoVocab', list);
}
function clearAutoVocab() { store.set('autoVocab', []); }

function getWindowBounds() { return store.get('windowBounds', null); }
function setWindowBounds(bounds) { store.set('windowBounds', bounds); }

module.exports = {
  getApiKey, setApiKey,
  getSttKey, setSttKey,
  getSttPrompt, setSttPrompt,
  getAutoVocab, addAutoVocab, clearAutoVocab,
  getWindowBounds, setWindowBounds,
};
