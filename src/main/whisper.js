// Groq（無料）と OpenAI Whisper API に対応
// キープレフィックスで自動判別: gsk_* → Groq、それ以外 → OpenAI

const DEFAULT_PROMPT = 'これは日本語の音声です。句読点を適切に付けて正確に文字起こしをしてください。';

function resolveEndpoint(apiKey) {
  if (apiKey && apiKey.startsWith('gsk_')) {
    return {
      url: 'https://api.groq.com/openai/v1/audio/transcriptions',
      // whisper-large-v3 は turbo より高精度（Groq で無料）
      model: 'whisper-large-v3',
    };
  }
  return {
    url: 'https://api.openai.com/v1/audio/transcriptions',
    model: 'whisper-1',
  };
}

async function transcribeAudio({ audioBuffer, apiKey, language = 'ja', prompt = '' }) {
  if (!apiKey) throw new Error('STT APIキーが設定されていません。設定画面から Groq または OpenAI のキーを入力してください。');

  // Whisper API は ISO 639-1 のみ対応（"ja-JP" → "ja"）
  const lang = (language || 'ja').split('-')[0];

  const { url, model } = resolveEndpoint(apiKey);

  const formData = new FormData();
  const blob = new Blob([audioBuffer], { type: 'audio/webm' });
  formData.append('file', blob, 'audio.webm');
  formData.append('model', model);
  formData.append('language', lang);
  formData.append('response_format', 'json');
  // temperature=0: 決定的な出力でブレをなくす
  formData.append('temperature', '0');
  // prompt: 文脈ヒント（ユーザー設定 + デフォルト）
  const finalPrompt = prompt ? `${DEFAULT_PROMPT} ${prompt}` : DEFAULT_PROMPT;
  formData.append('prompt', finalPrompt);

  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body?.error?.message || `HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.text || '';
}

module.exports = { transcribeAudio };
