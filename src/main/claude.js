const Anthropic = require('@anthropic-ai/sdk');

const PROMPTS = {
  tidy: `以下は音声文字起こしの生テキストです。
「えーと」「あの」「まあ」などのフィラーを除去し、適切な句読点を追加して読みやすく整形してください。
内容は変えず、言い回しも最小限の修正に留めてください。
整形後のテキストのみを出力してください。

テキスト:
{text}`,

  summary: `以下は音声文字起こしのテキストです。
要点を箇条書きで簡潔にまとめてください。

テキスト:
{text}`,
};

async function formatText({ text, mode, apiKey }) {
  if (!apiKey) throw new Error('APIキーが設定されていません。設定画面から入力してください。');
  if (!text.trim()) throw new Error('テキストが空です。');

  const prompt = PROMPTS[mode];
  if (!prompt) throw new Error(`不明なモード: ${mode}`);

  const client = new Anthropic({ apiKey });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt.replace('{text}', text) }],
  });

  return message.content[0].text;
}

module.exports = { formatText };
