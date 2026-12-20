---
id: yin-lip-sync-native-onrange-ipc
kind: feature
status: 进行中 · 旁支 feat/yin-lip-sync-native-onrange-ipc · 刀 1（底层 IPC）· 未 push、未开 PR
updated: 2026-12-21
---

# Yin Lip Sync 正式版 · 刀 1：原生 `onRange` 逐字回调通道

基线：`origin/develop` `2a8cd65d7`。Armstrong 已在真 Mac 实测 `AVSpeechSynthesizer` 的 EN/JA 逐字 `range` 回调（en-US 5 条 / ja-JP 9 条），并拍板方案 A。本刀只做底层 IPC + 单测，不含 `?lipSyncPoc=1` 任何 PoC 前端文件；不改 `index.html`、`main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。未 push、未开 PR、未合。不标已验，待 Armstrong 真机确认。

## 链路

`macos-speech-helper.swift`（`phase:"range"` JSON 行）→ `macosSpeechNative.js` `startMacosSpeechSpeak(..., { onRange })` → `ttsProvider.js` `createTtsProvider({ onRange })`（按 `sessionSeq` 防串台）→ `systemTtsIpc.js` `webContents.send('desktop:system-tts-range')` → `preload.js` `systemTts.onRange`。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/desktop/native/macos-speech-helper.swift` | `SpeakDelegate` 新增 `speechSynthesizer(_:willSpeakRangeOfSpeechString:utterance:)`，仅在 `didEmitStart && !finished` 时经 `emitJson` 输出 `{"command":"speak","ok":true,"phase":"range","location","length","charCount","elapsedMs"}`；`nsText = utterance.speechString as NSString`（UTF-16 偏移）；`elapsedMs` 以 `startedAt` 为基准，与 `started` 的 `startLatencyMs` 同一起点。 |
| `focus-tiger/desktop/voiceInput/macosSpeechNative.js` | `startMacosSpeechSpeak` 的 `deps.onRange` 可选；仅在传入时挂独立 stdout 行读取器，`started` 之后转发 `phase === "range"`，回调异常 try/catch 隔离；`close` / `error` 时解绑。不传 `onRange` 时行为与原来完全一致。 |
| `focus-tiger/desktop/systemTts/ttsProvider.js` | `createTtsProvider({ onRange })` 可选；传入时以 `(sample, locale, null, { onRange })` 调 `startSpeakFn`，转发前校验 `seq === sessionSeq`、`rangeForwardSeq === seq`、`status === "speaking"`。新会话会递增 `sessionSeq`；`stop()`、会话结束、启动失败会把 `rangeForwardSeq` 清零，且不改 `sessionSeq`，因此 `stop()` 原有返回语义不变。未配置 `onRange` 时仍按原来的两参数调用 `startSpeakFn`。 |
| `focus-tiger/desktop/systemTts/systemTtsIpc.js` | 新增 `emitRange`，沿用 `emitStatus` 的窗口 / webContents 销毁保护，转发到 `desktop:system-tts-range`。 |
| `focus-tiger/desktop/preload.js` | `createSystemTtsBridge()` 新增 `onRange: (cb) => subscribeChannel('desktop:system-tts-range', cb, true)`。 |
| `focus-tiger/src/core/systemTtsBridge.js` | 仅在 `getSystemTtsBridge` 返回类型 JSDoc 中补 `onRange`，零行为变更。 |
| `focus-tiger/desktop/voiceInput/macosSpeechNative.test.js` | 新增 6 条：started 后多条 range（含跨 chunk 半行）、started 前的 range 丢弃、回调抛错不影响 started/finished、close/error 后停止转发、无 onRange 向后兼容、stopped 语义不变。 |
| `focus-tiger/desktop/systemTts/ttsProvider.test.js` | 新增 5 条：透传与活跃会话转发、结束后丢弃、未配置时调用形态不变、新会话取代旧会话后旧 range 被拦截、stop 后丢弃且 stop 结果语义不变、回调抛错隔离。 |
| `focus-tiger/desktop/systemTts/systemTtsRangeChannel.test.js` | 新增 3 条源码契约：IPC 转发通道与销毁保护、preload `onRange`、Swift range JSON 字段。 |

## 闸门

- `node --test desktop/voiceInput/macosSpeechNative.test.js`：11/11 通过。
- `node --test desktop/systemTts/ttsProvider.test.js`：10/10 通过。
- `node --test desktop/systemTts/systemTtsRangeChannel.test.js desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js desktop/desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.test.js` 连同上面两份：37/37 通过。
- `docs:check`、`docs:consistency-check`：见提交前记录。
- Swift 未在本 Linux 环境编译（无 `swiftc`），需在真 Mac 上构建并复测 range 回调。

## 后续

刀 2 起的渲染层口型驱动另行派单；本刀不接任何 UI。
