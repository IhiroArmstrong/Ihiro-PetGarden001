---
ledger: 首包 · Kokoro-82M 神经 TTS Slice 2h：桌面 IPC 神经语音通道与状态查询扩展
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/system-tts-ipc-neural-channels（2026-12-28，Asia/Shanghai）

分支 `feat/system-tts-ipc-neural-channels`，基线 `origin/develop` `9f6eef9b9`。Kokoro-82M 神经 TTS Slice 2h：在 `systemTtsIpc.js` 透传可选 `neuralEngine`，新增只读神经状态查询通道与安全的神经音频推送辅助。未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/desktop/systemTts/systemTtsIpc.js`
  - 可选 `deps.neuralEngine` 透传给 `createTtsProvider`。未传入时仍走原来的 `createTtsProvider({ onRange: emitRange, onStatus: emitStatus })` 调用，行为与原来完全一致。
  - 新增只读通道 `desktop:system-tts-neural-status`（常量 `SYSTEM_TTS_NEURAL_STATUS_CHANNEL`），并纳入 `SYSTEM_TTS_CHANNELS`，重复 attach 时先 `removeHandler` 再注册。
  - 调用可选 `deps.getNeuralTtsStatus?.()`，兼容同步返回与 Promise。只输出 `{ state, engine, license }`；`state` 仅接受 `ready` / `preparing` / `offline`，否则返回 `null`。`engine` / `license` 只保留短的普通标签，路径、堆栈、错误文本或非字符串一律回落到 `Kokoro-82M` / `Apache-2.0`。未提供 getter、返回空值、同步或异步抛错时都返回 `null`，不抛出、不泄露堆栈或本机路径。
  - 新增推送辅助 `emitNeuralAudio(payload)`，通道 `desktop:system-tts-neural-audio`（常量 `SYSTEM_TTS_NEURAL_AUDIO_CHANNEL`）。窗口缺失、已销毁、`webContents` 缺失或已销毁时静默返回 `false`；`send` 抛错（销毁竞态）也返回 `false`；成功推送返回 `true`。
  - 可选 `deps.onNeuralAudioReady(emitNeuralAudio)` 供上游挂接；钩子同步抛错或返回被拒绝的 Promise 都不影响 attach。`emitNeuralAudio` 以不可枚举属性挂在返回的 provider 上，既有返回字段与 `Object.keys` 结果保持不变，方便后续 `desktop/main.js` 一行接入。
- `focus-tiger/desktop/systemTts/systemTtsIpc.test.js`：新增定向单测，覆盖上述透传、注册与清理、脱敏、失败回 `null`、推送与销毁保护、钩子回调。
- `focus-tiger/desktop/desktopTrayMarkerTtsGuard.test.js`：注册通道期望纳入 `desktop:system-tts-neural-status`，重复 attach 后通道数 5、`removed.length` 15。

## 未改动

`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`ttsProvider.js`、`neuralTtsModelStore.js`、`ISSUE_LEDGER.md`、`localeSliceModules.js`。渲染进程 preload 尚未暴露这两个新通道，留给后续接线。

## 守卫测试同步

Grokie 已放行把 `focus-tiger/desktop/desktopTrayMarkerTtsGuard.test.js` 修进本包。原用例「registers the four channels and survives repeated re-attach」断言注册通道恰好是原来的 4 个，且重复 attach 后 `removed.length` 为 12。本包已同步更新：用例名改为 five channels，期望列表纳入第 5 通道 `desktop:system-tts-neural-status`，`handlers.size` 从 4 调整为 5，`removed.length` 从 12 调整为 15（3 次 attach × 5 个通道）。断言仍是精确相等，没有放宽。该项不再是遗留项。

## 验证

`desktop/systemTts/*.test.js` 与 `desktop/desktopTrayMarkerTtsGuard.test.js` 在 Node 24.24.0 与 Node 20.20.2 定向运行。未做 Mac 真机验收。
