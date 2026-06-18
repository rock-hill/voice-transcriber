class WhisperEngine {
  constructor() {
    this._stream = null;
    this._recorder = null;
    this._chunks = [];
    this._isRecording = false;
    this._interimCb = null;
    this._finalCb = null;
    this._errorCb = null;
    this._lang = 'ja';
  }

  static isSupported() {
    return !!(navigator.mediaDevices && typeof MediaRecorder !== 'undefined');
  }

  start({ lang = 'ja' } = {}) {
    this._lang = lang;
    this._chunks = [];

    // 高品質収録設定
    // - channelCount: 1  → モノラル（Whisper は 16kHz モノラルに内部変換するため余分なデータ不要）
    // - sampleRate: 16000 → Whisper のネイティブサンプルレート
    // - echoCancellation: true → スピーカー音の回り込みを除去
    // - noiseSuppression: true → 環境ノイズを低減
    // - autoGainControl: true → 声の大小を自動補正
    const constraints = {
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        sampleSize: 16,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    };

    navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
      this._stream = stream;
      this._isRecording = true;

      // opus コーデック優先（圧縮率と音質のバランスが良い）
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      this._recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });

      this._recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this._chunks.push(e.data);
      };

      this._recorder.onstop = async () => {
        if (!this._isRecording) {
          await this._transcribeChunks();
        }
      };

      this._recorder.start();
    }).catch((err) => {
      if (this._errorCb) {
        this._errorCb(new Error(`マイクへのアクセスに失敗しました: ${err.message}`));
      }
    });
  }

  stop() {
    this._isRecording = false;
    if (this._recorder && this._recorder.state === 'recording') {
      this._recorder.stop();
    }
    if (this._stream) {
      this._stream.getTracks().forEach((t) => t.stop());
      this._stream = null;
    }
    if (this._interimCb) this._interimCb('');
  }

  async _transcribeChunks() {
    if (this._chunks.length === 0) return;

    const blob = new Blob(this._chunks, { type: 'audio/webm' });
    this._chunks = [];

    // 極端に短い音声（500ms 未満相当）はスキップ
    if (blob.size < 3000) return;

    try {
      const buffer = await blob.arrayBuffer();
      const result = await window.api.transcribeAudio(buffer, this._lang);
      if (result.ok) {
        if (result.text && result.text.trim() && this._finalCb) {
          this._finalCb(result.text.trim());
        }
      } else {
        if (this._errorCb) this._errorCb(new Error(result.message));
      }
    } catch (err) {
      if (this._errorCb) this._errorCb(err);
    }
  }

  onInterim(cb) { this._interimCb = cb; }
  onFinal(cb) { this._finalCb = cb; }
  onError(cb) { this._errorCb = cb; }
  isSupported() { return WhisperEngine.isSupported(); }
}
