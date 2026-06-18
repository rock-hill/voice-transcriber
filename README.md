# Voice Transcriber

どのアプリからでも **Cmd+Shift+Space** 一発で呼び出せる、Mac 用フローティング音声文字起こしアプリです。

## 主な機能

- **グローバルショートカット** (Cmd+Shift+Space) で表示/非表示
- **リアルタイム文字起こし** — Web Speech API (日本語対応)
- **Claude AI 整形** — フィラー除去・句読点追加 (`claude-sonnet-4-6`)
- **要約** — 要点を箇条書きに
- **ワンクリックコピー** でクリップボードへ
- **常に最前面**・フルスクリーンアプリの上にも表示
- ダークモード対応

## 必要環境

- macOS 12 Monterey 以降
- Node.js 18 以降
- Anthropic API キー（整形・要約を使う場合）

## セットアップ

```bash
git clone https://github.com/YOUR_NAME/voice-transcriber.git
cd voice-transcriber
npm install
npm start
```

## ビルド（配布用）

```bash
npm run build
# → dist/ に dmg と zip が生成されます
```

### 未署名アプリの開き方（Gatekeeper 回避）

ビルドしたアプリを初めて開く際は以下のいずれかで起動してください。

**方法 1: 右クリックメニュー**
1. `dist/` 内の `.app` を Finder で右クリック
2. 「開く」→ 「開く」で確認

**方法 2: xattr コマンド**
```bash
xattr -dr com.apple.quarantine "dist/Voice Transcriber.app"
open "dist/Voice Transcriber.app"
```

## 初回設定

### 1. マイク許可
初回起動時に「マイクへのアクセス」ダイアログが表示されます。「OK」を押してください。
表示されない場合は **システム設定 → プライバシーとセキュリティ → マイク** から手動で許可を与えてください。

### 2. Claude APIキーの設定
1. [Anthropic Console](https://console.anthropic.com/) で API キーを取得
2. アプリの **⚙ ボタン**（設定）を開く
3. キーを貼り付けて「保存」→「接続テスト」で確認

キーはローカルに暗号化保存されます（macOS の `safeStorage` を使用）。

## ショートカット一覧

| 操作 | ショートカット |
|------|--------------|
| 表示 / 非表示 | Cmd+Shift+Space |
| 録音 開始 / 停止 | Space（窓にフォーカス時） |
| 非表示 | Esc |

## 既知の制約

**Web Speech API について**

本アプリはデフォルトで `webkitSpeechRecognition`（Web Speech API）を使用しています。
この API は Google のサーバーを経由するため、**インターネット接続が必要**です。
また、Electron のビルド環境によっては `network` エラーが発生する場合があります。

その場合は以下を検討してください：
- `src/renderer/speech/` 内の `createEngine()` に `WhisperEngine` を追加する（将来の差し替え口あり）
- ローカル実行の [whisper.cpp](https://github.com/ggerganov/whisper.cpp) や OpenAI Whisper API への切り替え

## ファイル構成

```
voice-transcriber/
├── src/
│   ├── main/         # Electron Main プロセス
│   │   ├── main.js   # エントリポイント
│   │   ├── window.js # フローティングウィンドウ
│   │   ├── shortcut.js
│   │   ├── claude.js # Anthropic SDK
│   │   ├── store.js  # APIキー暗号化保存
│   │   └── ipc.js    # IPC ハンドラ
│   ├── preload/      # contextBridge
│   └── renderer/     # UI
│       ├── speech/   # SpeechEngine 抽象
│       ├── index.html
│       ├── styles.css
│       ├── renderer.js
│       ├── settings.html
│       └── settings.js
└── assets/           # アイコン等
```

## ライセンス

MIT
