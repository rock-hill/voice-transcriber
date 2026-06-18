/**
 * @typedef {Object} SpeechEngine
 * @property {(opts: {lang: string}) => void} start  - 認識開始
 * @property {() => void} stop                       - 認識停止
 * @property {(cb: (text: string) => void) => void} onInterim  - 中間結果
 * @property {(cb: (text: string) => void) => void} onFinal    - 確定結果
 * @property {(cb: (err: Error) => void) => void} onError      - エラー
 * @property {() => boolean} isSupported             - 実行環境で利用可能か
 */
