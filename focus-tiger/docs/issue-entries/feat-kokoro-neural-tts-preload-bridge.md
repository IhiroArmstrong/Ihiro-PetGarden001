---
ledger: 首包 · Kokoro-82M 神经 TTS Slice 2i：preload.js 神经语音桥接暴露
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/kokoro-neural-tts-preload-bridge（2026-12-28，Asia/Shanghai）

分支 `feat/kokoro-neural-tts-preload-bridge`，基线 `origin/develop` `9f6eef9b9`。Kokoro-82M 神经 TTS Slice 2i：在 `desktop/preload.js` 的 `createSystemTtsBridge()` 暴露只读神经状态查询与神经音频订阅。未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/desktop/preload.js`
  - `createSystemTtsBridge()` 新增 `getNeuralTtsStatus: () => ipcRenderer.invoke('desktop:system-tts-neural-status')`。
  - 新增 `onNeuralTtsAudio: (cb) => subscribeChannel('desktop:system-tts-neural-audio', cb, true)`，只把 payload 交给回调，返回可重复调用的退订函数；非函数回调沿用 `subscribeChannel` 的安全降级（返回空退订函数、不注册监听）。
  - 两个方法随 `systemTtsProbe` / `systemTts` 一起受原有 `desktop:system-tts-probe-allowed` / `desktop:system-tts-product-allowed` 放行标志控制；标志不是严格 `true` 时两个桥都不挂到 `desktopShell`，新方法也不可达。既有方法、冻结暴露方式与 `contextBridge.exposeInMainWorld('desktopShell', desktopShell)` 不变。
- `focus-tiger/desktop/preloadNeuralTtsBridge.test.js`：新增定向单测，用 mock `electron` 求值 preload，覆盖状态查询通道与返回值透传（含 `null`）、音频订阅通道与 payload 透传、退订幂等、非函数回调降级、放行标志关闭时的隔离、源码通道名与既有方法保留。

## 未改动

`desktop/main.js`、`desktop/systemTts/*`、`desktop/desktopTrayMarkerTtsGuard.test.js`、`desktop/preloadBridgeLifecycleGuard.test.js`、`src/ui/*`、`index.html`、`Z_INDEX.md`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。既有 preload 守卫单测不锁定 `systemTts` 的方法清单，无需同步更新。

## 依赖说明

`desktop:system-tts-neural-status` 与 `desktop:system-tts-neural-audio` 由 Slice 2h（`feat/system-tts-ipc-neural-channels`，尚未合入）在主进程注册。2h 合入前，渲染进程调用 `getNeuralTtsStatus()` 会因无 handler 被拒绝，`onNeuralTtsAudio` 不会收到推送；本刀不改主进程。

## 验证

- Node 24.24.0：`desktop/*.test.js` 382/382 通过。
- Node 20.20.2：新增 `preloadNeuralTtsBridge.test.js` 11/11 通过；`desktop/*.test.js` 357 项中 355 通过，2 个文件在加载阶段失败：`desktop/desktopHardeningTrayAndFaultTolerance.test.js` 与 `desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js` 都 `import { registerHooks } from 'node:module'`，Node 20 不提供该导出。把 `preload.js` 还原为基线版本后同样失败，属基线既有问题，与本刀无关；排除这两个文件后其余 355 项全部通过。未修改这两个文件。
- 未做 Mac 真机验收。
