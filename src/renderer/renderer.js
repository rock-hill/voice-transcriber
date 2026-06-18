(() => {
  const mainView = document.getElementById('main-view');
  const settingsView = document.getElementById('settings-view');
  const transcriptEl = document.getElementById('transcript');
  const btnMic = document.getElementById('btn-mic');
  const btnTidy = document.getElementById('btn-tidy');
  const btnSummary = document.getElementById('btn-summary');
  const btnCopy = document.getElementById('btn-copy');
  const btnClear = document.getElementById('btn-clear');
  const btnSettings = document.getElementById('btn-settings');
  const btnClose = document.getElementById('btn-close');
  const errorBanner = document.getElementById('error-banner');
  const toastEl = document.getElementById('toast');

  const btnSettingsBack = document.getElementById('btn-settings-back');
  const sttKeyInput = document.getElementById('stt-key-input');
  const btnSaveStt = document.getElementById('btn-save-stt');
  const btnClearStt = document.getElementById('btn-clear-stt');
  const sttStatus = document.getElementById('stt-status');
  const sttPromptInput = document.getElementById('stt-prompt-input');
  const btnSavePrompt = document.getElementById('btn-save-prompt');
  const btnClearPrompt = document.getElementById('btn-clear-prompt');
  const promptStatus = document.getElementById('prompt-status');
  const autoVocabCount = document.getElementById('auto-vocab-count');
  const btnClearVocab = document.getElementById('btn-clear-vocab');
  const vocabStatus = document.getElementById('vocab-status');
  const apiKeyInput = document.getElementById('api-key-input');
  const btnSaveKey = document.getElementById('btn-save-key');
  const btnTestKey = document.getElementById('btn-test-key');
  const btnClearKey = document.getElementById('btn-clear-key');
  const settingsStatus = document.getElementById('settings-status');

  let isRecording = false;
  let isTranscribing = false;
  let finalText = '';
  let engine = null;
  let toastTimer = null;

  // --- トースト ---
  function showToast(msg, duration = 2000) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (duration > 0) toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    toastEl.classList.remove('show');
  }

  // --- エラーバナー ---
  function showError(msg) { errorBanner.textContent = msg; errorBanner.classList.add('show'); }
  function clearError() { errorBanner.classList.remove('show'); }

  // --- テキスト表示 ---
  function renderTranscript(interimText = '') {
    transcriptEl.innerHTML = '';
    if (finalText) {
      const f = document.createElement('span');
      f.className = 'text-final';
      f.textContent = finalText;
      transcriptEl.appendChild(f);
    }
    if (interimText) {
      const i = document.createElement('span');
      i.className = 'text-interim';
      i.textContent = (finalText ? ' ' : '') + interimText;
      transcriptEl.appendChild(i);
    }
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
  }

  // --- SpeechEngine 初期化 ---
  function initEngine() {
    engine = createEngine();
    if (!engine) {
      showError('音声認識がこの環境で利用できません。');
      btnMic.disabled = true;
      return;
    }

    engine.onInterim((text) => renderTranscript(text));

    engine.onFinal((text) => {
      // Whisper の場合、録音停止後にここが呼ばれる
      if (isTranscribing) {
        isTranscribing = false;
        btnMic.disabled = false;
        hideToast();
      }
      finalText += (finalText ? '\n' : '') + text;
      renderTranscript('');
    });

    engine.onError((err) => {
      isTranscribing = false;
      btnMic.disabled = false;
      hideToast();
      isRecording = false;
      btnMic.classList.remove('recording');
      btnMic.title = '録音開始';
      showError(err.message);
    });
  }

  // --- 録音制御 ---
  function startRecording() {
    if (!engine || isTranscribing) return;
    clearError();

    const proceed = () => {
      isRecording = true;
      btnMic.classList.add('recording');
      btnMic.title = '録音停止';
      engine.start({ lang: 'ja-JP' });
    };

    // WhisperEngine の場合は STT キーを先に確認
    if (engine instanceof WhisperEngine) {
      window.api.hasSttKey().then((has) => {
        if (!has) {
          showError('STT APIキーが未設定です。⚙ 設定から Groq のキーを入力してください（無料）。');
          return;
        }
        proceed();
      });
    } else {
      proceed();
    }
  }

  function stopRecording() {
    if (!engine || !isRecording) return;
    isRecording = false;
    btnMic.classList.remove('recording');
    btnMic.title = '録音開始';

    // Whisper は停止後に非同期で onFinal が来るまで「文字起こし中」表示
    if (engine instanceof WhisperEngine) {
      isTranscribing = true;
      btnMic.disabled = true;
      showToast('文字起こし中...', 0);
    }

    engine.stop();
  }

  btnMic.addEventListener('click', () => {
    if (isRecording) stopRecording();
    else startRecording();
  });

  btnCopy.addEventListener('click', async () => {
    const text = finalText.trim();
    if (!text) { showToast('コピーするテキストがありません'); return; }
    await navigator.clipboard.writeText(text);
    showToast('コピーしました ✓');
  });

  btnClear.addEventListener('click', () => {
    if (isRecording) stopRecording();
    finalText = '';
    renderTranscript('');
    clearError();
  });

  async function callClaude(mode) {
    const text = finalText.trim();
    if (!text) { showToast('テキストがありません'); return; }
    const hasKey = await window.api.hasApiKey();
    if (!hasKey) {
      showError('Claude APIキーが未設定です。⚙ 設定から入力してください。');
      return;
    }
    if (isRecording) stopRecording();
    btnTidy.disabled = true;
    btnSummary.disabled = true;
    showToast('Claude で処理中...', 0);
    const res = await window.api.formatText(text, mode);
    btnTidy.disabled = false;
    btnSummary.disabled = false;
    if (res.ok) {
      finalText = res.result;
      renderTranscript('');
      showToast(mode === 'tidy' ? '整形しました ✓' : '要約しました ✓');
    } else {
      hideToast();
      showError(res.message);
    }
  }

  btnTidy.addEventListener('click', () => callClaude('tidy'));
  btnSummary.addEventListener('click', () => callClaude('summary'));
  btnClose.addEventListener('click', () => window.api.hideWindow());

  // --- 設定パネル ---
  function showSettings() {
    mainView.classList.add('hidden');
    settingsView.classList.remove('hidden');
    window.api.settingsMode(true);
    window.api.hasSttKey().then((has) => {
      sttKeyInput.placeholder = has ? '設定済み（変更する場合は新しいキーを入力）' : 'gsk_... または sk-...';
    });
    window.api.hasApiKey().then((has) => {
      apiKeyInput.placeholder = has ? '設定済み（変更する場合は新しいキーを入力）' : 'sk-ant-...';
    });
    window.api.getSttPrompt().then((p) => { sttPromptInput.value = p || ''; });
    window.api.getAutoVocab().then((vocab) => {
      autoVocabCount.textContent = `${vocab.length} 語`;
    });
    setSttStatus('', '');
    setClaudeStatus('', '');
    setPromptStatus('', '');
    vocabStatus.textContent = '';
    vocabStatus.className = 'settings-status';
  }

  function hideSettings() {
    settingsView.classList.add('hidden');
    mainView.classList.remove('hidden');
    window.api.settingsMode(false);
    sttKeyInput.value = '';
    apiKeyInput.value = '';
  }

  btnSettings.addEventListener('click', showSettings);
  btnSettingsBack.addEventListener('click', hideSettings);

  function setSttStatus(msg, type = '') {
    sttStatus.textContent = msg;
    sttStatus.className = 'settings-status ' + type;
  }
  function setPromptStatus(msg, type = '') {
    promptStatus.textContent = msg;
    promptStatus.className = 'settings-status ' + type;
  }
  function setClaudeStatus(msg, type = '') {
    settingsStatus.textContent = msg;
    settingsStatus.className = 'settings-status ' + type;
  }

  btnSaveStt.addEventListener('click', async () => {
    const key = sttKeyInput.value.trim();
    if (!key) { setSttStatus('キーを入力してください', 'err'); return; }
    await window.api.setSttKey(key);
    sttKeyInput.value = '';
    sttKeyInput.placeholder = '設定済み（変更する場合は新しいキーを入力）';
    setSttStatus('保存しました ✓（録音して動作確認してください）', 'ok');
  });

  btnClearStt.addEventListener('click', async () => {
    await window.api.setSttKey(null);
    sttKeyInput.value = '';
    sttKeyInput.placeholder = 'gsk_... または sk-...';
    setSttStatus('削除しました', 'ok');
  });

  btnSavePrompt.addEventListener('click', async () => {
    const prompt = sttPromptInput.value.trim();
    await window.api.setSttPrompt(prompt);
    setPromptStatus('保存しました ✓', 'ok');
  });

  btnClearPrompt.addEventListener('click', async () => {
    await window.api.setSttPrompt('');
    sttPromptInput.value = '';
    setPromptStatus('クリアしました', 'ok');
  });

  btnClearVocab.addEventListener('click', async () => {
    await window.api.clearAutoVocab();
    autoVocabCount.textContent = '0 語';
    vocabStatus.textContent = 'リセットしました';
    vocabStatus.className = 'settings-status ok';
  });

  btnSaveKey.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (!key) { setClaudeStatus('キーを入力してください', 'err'); return; }
    await window.api.setApiKey(key);
    apiKeyInput.value = '';
    apiKeyInput.placeholder = '設定済み（変更する場合は新しいキーを入力）';
    setClaudeStatus('保存しました ✓', 'ok');
  });

  btnTestKey.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim() || null;
    const has = !key && await window.api.hasApiKey();
    if (!key && !has) { setClaudeStatus('キーが未設定です', 'err'); return; }
    setClaudeStatus('接続テスト中...');
    const res = await window.api.testApiKey(key);
    if (res.ok) setClaudeStatus('接続成功 ✓', 'ok');
    else setClaudeStatus(res.message, 'err');
  });

  btnClearKey.addEventListener('click', async () => {
    await window.api.setApiKey(null);
    apiKeyInput.value = '';
    apiKeyInput.placeholder = 'sk-ant-...';
    setClaudeStatus('削除しました', 'ok');
  });

  document.querySelectorAll('.link[data-url]').forEach((el) => {
    el.addEventListener('click', () => window.open(el.dataset.url, '_blank'));
  });

  document.addEventListener('keydown', (e) => {
    const inSettings = !settingsView.classList.contains('hidden');
    if (e.key === 'Escape') {
      if (inSettings) hideSettings();
      else window.api.hideWindow();
    }
    if (e.key === ' ' && !inSettings && e.target === document.body) {
      e.preventDefault();
      btnMic.click();
    }
  });

  initEngine();
})();
