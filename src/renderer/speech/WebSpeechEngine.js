class WebSpeechEngine {
  constructor() {
    this._recognition = null;
    this._interimCb = null;
    this._finalCb = null;
    this._errorCb = null;
  }

  static isSupported() {
    return typeof webkitSpeechRecognition !== 'undefined' || typeof SpeechRecognition !== 'undefined';
  }

  start({ lang = 'ja-JP' } = {}) {
    const SR = window.webkitSpeechRecognition || window.SpeechRecognition;
    const r = new SR();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;

    r.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += t;
        } else {
          interim += t;
        }
      }
      if (final && this._finalCb) this._finalCb(final);
      if (this._interimCb) this._interimCb(interim);
    };

    r.onerror = (event) => {
      if (this._errorCb) {
        const msgs = {
          'network': 'ネットワークエラー: Web Speech API には Google サーバーへの接続が必要です。',
          'not-allowed': 'マイクへのアクセスが拒否されました。システム設定でマイクを許可してください。',
          'no-speech': null, // 無音は無視
        };
        const msg = msgs[event.error];
        if (msg !== null) {
          this._errorCb(new Error(msg || `音声認識エラー: ${event.error}`));
        }
      }
    };

    r.onend = () => {
      // continuous=true でも稀に終了する場合、エラーがなければ再起動
      if (this._recognition === r) {
        try { r.start(); } catch {}
      }
    };

    this._recognition = r;
    r.start();
  }

  stop() {
    if (this._recognition) {
      const r = this._recognition;
      this._recognition = null;
      r.onend = null;
      try { r.stop(); } catch {}
    }
    if (this._interimCb) this._interimCb('');
  }

  onInterim(cb) { this._interimCb = cb; }
  onFinal(cb) { this._finalCb = cb; }
  onError(cb) { this._errorCb = cb; }
  isSupported() { return WebSpeechEngine.isSupported(); }
}
