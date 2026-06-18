# 設計書: Mac用 音声文字起こしアプリ（Electron）

> 本ドキュメントは実装着手前の **設計** です。全体構成・主要な技術判断・ファイル構成・検証方法を確定させます。

## 1. 目的（なぜ作るのか）

どのアプリを使っていても、グローバルショートカット（Cmd+Shift+Space）一発でフローティングウィンドウを呼び出し、
話した内容をリアルタイムで文字起こし → ワンクリックでコピーできる常駐型の補助ツール。
さらに Claude API で「えーと」等のフィラー除去・句読点整形・要約を行い、そのまま貼り付けられる清書テキストを得る。

### 確定方針
- **文字起こしエンジンは差し替え可能な設計**: Web Speech API を主エンジンにしつつ、`SpeechEngine` インターフェースで抽象化し、後から Whisper（ローカル/クラウド）等へ差し替え可能にする。Electron では `webkitSpeechRecognition` が Google サーバー依存で動作しないビルドがある既知リスクへのヘッジ。
- **配布はソース配布＋各自ローカルビルド**: GitHub にソース公開、各自 `npm install && npm run build` で利用。コード署名・notarization は対象外（README に Gatekeeper 回避手順のみ記載）。

---

## 2. アーキテクチャ全体像

Electron の標準的なプロセス分離構成。セキュリティのため `contextIsolation: true` / `nodeIntegration: false` を厳守し、
Renderer からは preload 経由の最小 API のみ公開する。

```
┌─────────────────────────── Main Process (Node) ───────────────────────────┐
│ ・アプリライフサイクル / 単一インスタンス化                                  │
│ ・BrowserWindow（フローティング窓）の生成・表示/非表示トグル                 │
│ ・globalShortcut で Cmd+Shift+Space を登録                                   │
│ ・Claude API 呼び出し（APIキーはMainのみが保持。ネットワークもMain側）        │
│ ・electron-store + safeStorage でAPIキーを暗号化保存                          │
│ ・session.setPermissionRequestHandler でマイク許可を付与                      │
└───────────────▲───────────────────────────────────────▲────────────────────┘
                │ IPC (ipcMain.handle / webContents.send)  │
┌───────────────┴──────────── preload.js ─────────────────┴───────────────────┐
│ contextBridge.exposeInMainWorld('api', { ...許可した関数のみ... })            │
└───────────────▲─────────────────────────────────────────────────────────────┘
                │ window.api.*（薄いブリッジ）
┌───────────────┴──────────── Renderer (Chromium) ────────────────────────────┐
│ ・UI（フローティングカード / マイクボタン / コピー・クリア・設定）            │
│ ・SpeechEngine 抽象（既定: WebSpeechEngine = webkitSpeechRecognition）        │
│ ・録音中アニメーション、ダークモード                                          │
│ ・整形は window.api.formatText() でMainへ委譲                                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 主要な技術判断
- **Claude API 呼び出しは Main プロセスで実行**: APIキーを Renderer に晒さない。Renderer はIPC `format-text` を呼ぶだけ。`@anthropic-ai/sdk` を Main で使用（モデル `claude-sonnet-4-6`）。
- **APIキー保存は electron-store + safeStorage**: 平文JSONを避け、`safeStorage.encryptString()` で暗号化した文字列を electron-store に格納（macOS Keychain 由来の鍵で暗号化）。
- **文字起こしは Renderer 側**: Web Speech API はブラウザAPIのため Renderer で動かす。`SpeechEngine` インターフェースで実装を隠蔽し差し替え可能に。
- **フローティング窓は macOS panel 化**: 他アプリ・フルスクリーンの上にも浮かせるため `alwaysOnTop('screen-saver')` + `setVisibleOnAllWorkspaces`。

---

## 3. プロジェクト構成（GitHub公開を想定）

```
voice-transcriber/
├── package.json              # deps / scripts / electron-builder 設定
├── README.md                 # セットアップ・使い方・既知の制約・Gatekeeper手順
├── LICENSE                   # MIT
├── .gitignore                # node_modules, dist, .env など
├── .editorconfig
├── electron-builder.yml      # mac(dmg/zip) ビルド設定（未署名）
├── assets/
│   ├── icon.icns             # アプリアイコン
│   └── trayTemplate.png      # （任意）メニューバー常駐用
├── src/
│   ├── main/
│   │   ├── main.js           # エントリ。app初期化, 単一インスタンス, 窓生成
│   │   ├── window.js         # フローティング窓の生成・トグル・位置記憶
│   │   ├── shortcut.js       # globalShortcut 登録/解除
│   │   ├── claude.js         # Anthropic SDK ラッパ（整形/要約プロンプト）
│   │   ├── store.js          # electron-store + safeStorage（APIキー暗号化）
│   │   └── ipc.js            # ipcMain.handle 群（format-text, get/set-key, toggle 等）
│   ├── preload/
│   │   └── preload.js        # contextBridge で window.api を公開
│   └── renderer/
│       ├── index.html        # フローティングUIの土台
│       ├── styles.css        # ダークモード / マイク発光アニメ / コンパクトカード
│       ├── renderer.js       # UI制御 + SpeechEngine 利用 + IPC呼び出し
│       ├── settings.html     # 設定（APIキー入力）画面
│       ├── settings.js
│       └── speech/
│           ├── SpeechEngine.js     # インターフェース定義（JSDoc型）
│           ├── WebSpeechEngine.js  # 既定実装（webkitSpeechRecognition, lang='ja-JP'）
│           └── index.js            # createEngine() ファクトリ（将来 whisper を追加）
└── docs/
    └── architecture.md        # 本設計の要約（任意）
```

---

## 4. 文字起こしエンジン抽象（差し替え可能設計の中核）

`SpeechEngine` を共通インターフェースとし、Renderer は具象実装を意識しない。

```js
// src/renderer/speech/SpeechEngine.js （契約。JSDocで型を表現）
/**
 * @typedef {Object} SpeechEngine
 * @property {(opts:{lang:string}) => void} start            // 認識開始
 * @property {() => void} stop                               // 認識停止
 * @property {(cb:(text:string)=>void) => void} onInterim    // 中間結果（リアルタイム表示用）
 * @property {(cb:(text:string)=>void) => void} onFinal      // 確定結果（追記用）
 * @property {(cb:(err:Error)=>void) => void} onError        // network 等のエラー
 * @property {() => boolean} isSupported                     // 実行環境で利用可能か
 */
```

- **WebSpeechEngine（既定）**: `webkitSpeechRecognition` を `continuous=true, interimResults=true, lang='ja-JP'` で利用。
  `onresult` で interim/final を振り分け、`onerror`（特に `network`/`not-allowed`）を `onError` に通知。
- **createEngine()**: `index.js` で環境判定。`WebSpeechEngine.isSupported()` が false の場合は UI に「この環境では Web Speech API が使えません」とフォールバック案内を表示。
  将来 `WhisperEngine`（Main側でローカル whisper.cpp / クラウドWhisper API を呼ぶ実装）を追加する差し込み口をコメントで明示。
- 切替方針: 設定画面に「文字起こしエンジン」選択を将来追加できるよう、選択値を electron-store に保持する前提だけ用意（v1 は Web Speech 固定でUIは隠す）。

---

## 5. Claude API 連携（テキスト整形・要約）

- 場所: **Main プロセス**（`src/main/claude.js`）。`@anthropic-ai/sdk` を使用。
- モデル: `claude-sonnet-4-6`。
- IPC: Renderer → `window.api.formatText({ text, mode })` → `ipcMain.handle('format-text')` → Anthropic 呼び出し → 整形済みテキストを返す。
- mode: `'tidy'`（フィラー除去＋句読点整形）/ `'summary'`（要約）の2種をプロンプトで切替。
- エラー処理: APIキー未設定・401・ネットワーク失敗を Renderer に返し、UIでトースト表示。
- レート/コスト配慮: 整形は録音停止後にユーザーがボタン押下したときのみ実行（リアルタイム逐次呼び出しはしない）。

> 注: Claude API は音声そのものの文字起こしには使わない（テキスト整形・要約専用）。音声→テキストは SpeechEngine が担当。

---

## 6. APIキーの保存（ローカル・暗号化）

- `electron-store` に保存。ただし平文回避のため **`safeStorage`** で暗号化してから格納。
  - 保存時: `safeStorage.isEncryptionAvailable()` を確認 → `encryptString(key)` → base64 にして store へ。
  - 読込時: store から取り出し → `decryptString(buffer)`。
  - 非対応環境（まれ）のみ平文フォールバックし、README に注意書き。
- 設定画面（`settings.html`）でキー入力・保存・クリア。マスク表示（●●●●）＋「接続テスト」ボタンで疎通確認。

---

## 7. グローバルショートカット & フローティングウィンドウ

### globalShortcut（`src/main/shortcut.js`）
- `app.whenReady()` 後に `globalShortcut.register('CommandOrControl+Shift+Space', toggleWindow)`。
- `app.on('will-quit')` で `globalShortcut.unregisterAll()`。
- 登録失敗（他アプリが占有）時はメニューバー通知。

### BrowserWindow（`src/main/window.js`）
主要オプション:
```js
new BrowserWindow({
  width: 360, height: 220,
  frame: false, transparent: true, resizable: false,
  alwaysOnTop: true, skipTaskbar: true, show: false,
  fullscreenable: false, hasShadow: true,
  webPreferences: { preload, contextIsolation: true, nodeIntegration: false }
})
win.setAlwaysOnTop(true, 'screen-saver')          // フルスクリーンアプリの上にも
win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
```
- トグル: 表示中なら hide、非表示なら「現在のカーソル位置のディスプレイ中央寄り上部」に move して show + focus。
- 位置記憶: 直近表示位置を electron-store に保存して次回復元。
- Dock: 常駐補助ツールとして `app.dock.hide()`（任意。メニューバー常駐 Tray を併用するならアイコン提供）。
- フォーカス喪失で自動 hide するか（Esc/blur で隠す）は設定可能にする。v1 は Esc で hide、blur では隠さない。

### macOS 固有
- マイク権限: `Info.plist` に `NSMicrophoneUsageDescription` を設定（electron-builder の `extendInfo`）。
- `session.defaultSession.setPermissionRequestHandler` で `media` 要求を許可。
- 初回起動時、システム設定 > プライバシー > マイク の許可が必要 → README に明記。

---

## 8. UI 設計（Renderer）

- **レイアウト**: 角丸・半透明のコンパクトカード。上部にタイトル＋設定(⚙)・閉じる(×)、中央に文字起こしテキスト領域（スクロール可）、下部に操作バー。
- **操作バー**: 🎤 録音開始/停止トグル、📋 コピー、🗑 クリア、✨ 整形(Claude)、要約。
- **録音中アニメーション**: マイクアイコンに発光（pulse）アニメ。CSS `@keyframes` で `box-shadow`/`opacity` を脈動。録音状態は赤系アクセント。
- **リアルタイム表示**: interim を薄字、final を通常字で追記表示（確定したら色を確定色へ）。
- **ダークモード**: `prefers-color-scheme` 対応＋CSS変数でテーマ切替。既定はダーク。
- **コピー**: `navigator.clipboard.writeText`（Renderer）。成功でトースト「コピーしました」。
- **クリア**: テキスト全消去（誤操作対策で直近1回 Undo を任意検討）。
- **アクセシビリティ**: キーボード操作（Space=録音トグル、Cmd+C相当=コピー）。

---

## 9. package.json（依存・スクリプト概要）

- dependencies: `electron-store`, `@anthropic-ai/sdk`
- devDependencies: `electron`, `electron-builder`
- scripts:
  - `start`: `electron .`
  - `dev`: `electron .`（必要なら `--inspect`）
  - `build`: `electron-builder --mac`（dmg + zip、未署名）
  - `lint`（任意）
- `main`: `src/main/main.js`
- electron-builder（`electron-builder.yml`）: `mac.target: [dmg, zip]`, `mac.category`, `extendInfo.NSMicrophoneUsageDescription`, アイコン指定、`identity: null`（未署名）。

---

## 10. README.md の構成（作成物）

1. 概要・スクリーンショット（プレースホルダ）
2. 主な機能
3. 必要環境（macOS, Node, Apple Silicon/Intel）
4. セットアップ: `git clone` → `npm install` → `npm start`
5. ビルド: `npm run build`（dist に dmg/zip）
6. **未署名アプリの開き方**（Gatekeeper回避: 右クリック→開く / `xattr -dr com.apple.quarantine`）
7. 初回設定: マイク許可、Claude APIキーの入力
8. **既知の制約**: Web Speech API は環境により動作しない場合がある旨と、将来の Whisper 差し替え方針
9. ショートカット一覧
10. ライセンス（MIT）

---

## 11. 実装手順（このプランを承認後に着手する順序）

1. リポジトリ初期化 + `package.json` / `.gitignore` / `LICENSE`。
2. Main: `main.js`（単一インスタンス・ライフサイクル）→ `window.js` → `shortcut.js`。
3. preload + `window.api` ブリッジ最小定義。
4. Renderer: `index.html` + `styles.css`（ダーク・アニメ）+ `renderer.js` の骨格。
5. SpeechEngine 抽象 + WebSpeechEngine 実装、リアルタイム表示を接続。
6. 設定画面 + `store.js`（safeStorage 暗号化）+ APIキー保存/接続テスト。
7. `claude.js` + IPC `format-text`、整形/要約ボタン接続。
8. コピー/クリア/トースト、Esc で hide 等の仕上げ。
9. macOS 権限（Info.plist / permission handler）+ electron-builder 設定。
10. README 作成、`npm run build` 動作確認。

---

## 12. 検証（動作確認の観点）

- **起動**: `npm start` でフローティング窓が出る（または最初は非表示で、Cmd+Shift+Space で出る）。
- **グローバルショートカット**: 別アプリ（例: ブラウザ全画面）前面でも Cmd+Shift+Space で表示/非表示が切り替わる。
- **最前面 / フルスクリーン**: 他アプリ・フルスクリーンの上に浮く。
- **マイク許可**: 初回に許可ダイアログ → 許可後に録音可能。
- **文字起こし**: 🎤 で録音開始、日本語を話すと interim→final がリアルタイム反映。`network` エラー時はUIに案内（Web Speech 制約の確認ポイント）。
- **整形/要約**: APIキー設定後、✨ で Claude 整形結果に置換／要約が出る。キー未設定/誤キーでエラートースト。
- **コピー/クリア**: 📋 でクリップボードへ（他アプリに貼り付け確認）、🗑 で消去。
- **キー保存**: アプリ再起動後もキーが保持され、store ファイルが平文でないこと（暗号化確認）。
- **ビルド**: `npm run build` で dmg/zip が `dist/` に生成、未署名でも手順通りに起動可能。

---

## 13. リスクと対応

- **Web Speech API が動かないビルドがある（最大リスク）** → SpeechEngine 抽象で隔離済み。UIでエラー検知し案内、将来 WhisperEngine を追加可能。README に明記。
- **未署名ゆえの Gatekeeper 警告** → README に回避手順。署名が必要になれば electron-builder 設定に identity を足すだけ。
- **APIキー漏洩** → Renderer に出さず Main 保持、safeStorage 暗号化。
- **ショートカット競合** → 登録失敗を検知し通知、将来キー変更UIを追加できる構成。
