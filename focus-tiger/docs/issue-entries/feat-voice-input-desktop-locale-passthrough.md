---
ledger: 语音输入桌面侧 { locale } 透传核对与补齐（en-US / ja-JP）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# feat/voice-input-desktop-locale-passthrough

状态：**跟进中**（未标已验；只跑定向单测与 `check:bundle-prepush`，未在 Electron macOS 真机验证日语听写）。基线 `origin/develop` `b7574853b`。配套渲染层 `feat/voice-input-ja-and-batch4-guard`（待推 bundle）会在 `getGate()` / `start()` 传入 `{ locale }`。

## 逐跳核对（改前）

- `desktop/preload.js` `createVoiceInputBridge`：`getGate: () => …invoke('desktop:voice-input-gate')`、`start: () => …invoke('desktop:voice-input-start')`，**丢弃**渲染层参数。
- `desktop/voiceInput/voiceInputIpc.js`：两个 handler 不接参数；provider 构造时写死 `locale: 'en-US'`。
- `desktop/voiceInput/speechProvider.js`：locale 在构造时固定为常量，`probeOnDeviceGate()` / `startListening()` 不接受单次调用 locale。
- `desktop/voiceInput/macosSpeechNative.js`：`probeMacosOnDeviceGate(locale)` / `startMacosSpeechTranscribe(locale, …)` 已把 locale 作为 `--locale` 传给 helper，本身不丢。
- `desktop/native/macos-speech-helper.swift`：读取 `--locale` 并交给 `SFSpeechRecognizer(locale:)`，本身不丢。

结论：locale 在 preload、IPC、provider 三跳丢失，桌面端永远用 en-US。

## 改动

- 新增 `desktop/voiceInput/voiceInputLocale.js`：`normalizeVoiceInputLocale(input)` 白名单规范化。接受 `{ locale }` 或裸字符串；`en` / `en-US` / `en_US` / `en-*` → `en-US`；`ja` / `ja-JP` / `ja_JP` / `ja-*` → `ja-JP`；空值、非字符串、未知值 → `en-US`。只有这两个固定值会进入 helper 的 `--locale` 参数。
- `desktop/preload.js`：`getGate(options)` / `start(options)` 原样转发 options；不传参时仍为 `undefined`，行为与原来一致。
- `desktop/voiceInput/voiceInputIpc.js`：`gate` / `start` handler 读取第二个参数并规范化后传给 provider。
- `desktop/voiceInput/speechProvider.js`：locale 改为可变的当前值；`probeOnDeviceGate(requestedLocale)` / `startListening(requestedLocale)` 在传入 locale 时规范化并采用，未传时沿用当前值（默认 `en-US`）。单次 start 在进入时锁定本次 locale，gate 与 transcribe 用同一个值，避免并发调用串语言。非 darwin 分支同样记录请求 locale。
- `macosSpeechNative.js` 与 Swift helper 未改。

未动：`src/locales/`、`localeSliceModules.js`、`src/main.js`、`desktop/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 单测

- 新增 `desktop/voiceInput/voiceInputLocalePassthrough.test.js`（29 条）：规范化矩阵；preload 转发 `{ locale }` 与无参兼容；IPC gate / start 的规范化与透传；provider 单次调用 locale 与 snapshot；native transcribe spawn 参数带 `--locale ja-JP`，以及 gate 转发 locale 的源码契约。

## 已知限制

- 待推 `fix-p1-desktop-hardening-and-tray-path.bundle` 也改 `speechProvider.js`（仅 `mapSpeechFailureReason` 文案），文件有交集，合并顺序见交付说明。
- 语言切换发生在正在听写时不会改变当前会话；下一次 gate / start 生效。
