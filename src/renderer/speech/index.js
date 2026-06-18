// SpeechEngine ファクトリ
// Whisper（Groq/OpenAI）をプライマリ、WebSpeech はフォールバック
//
// 将来の追加:
//   case 'local-whisper': return new LocalWhisperEngine();
//   case 'azure': return new AzureSpeechEngine();

function createEngine(preferWeb = false) {
  if (!preferWeb && WhisperEngine.isSupported()) {
    return new WhisperEngine();
  }
  if (WebSpeechEngine.isSupported()) {
    return new WebSpeechEngine();
  }
  return null;
}
