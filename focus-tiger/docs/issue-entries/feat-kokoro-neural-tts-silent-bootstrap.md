---
ledger: 首包 · 阿寅离线神经 TTS Slice 2f：桌面端首次静默下载、退避重试与热切状态协调器
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/kokoro-neural-tts-silent-bootstrap（2026-12-28，Asia/Shanghai）

分支 `feat/kokoro-neural-tts-silent-bootstrap`，基线 `origin/develop` `df954ce00`。Kokoro-82M 神经 TTS Slice 2f：新增独立的首次静默下载与热切状态协调器。未接线到 `desktop/main.js`，未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/desktop/systemTts/neuralTtsSilentBootstrap.js`：新增 `createNeuralTtsSilentBootstrap(options)`。只读复用 `neuralTtsModelStore.js` 的 `getModelReadiness` / `ensureNeuralTtsModelsReady`，两者均可注入以便单测。
  - `start()` 幂等、非阻塞：先查就绪；已就绪直接转 `ready` 并调用一次 `onReady` 触发热切，不发起下载。未就绪转 `preparing`，后台静默下载校验，成功后转 `ready` 并调用一次 `onReady`。
  - 失败或离线转 `offline`，按 `baseDelayMs * 2^n`（上限 `maxDelayMs`）做有限次指数退避，达到 `maxRetries` 后不再排定时器。
  - `retry()` 手动重查：已释放、已就绪或正在进行时为空操作；`offline` 时取消待执行的退避定时器并重置自动重试次数。
  - `dispose()` 清退避定时器、abort 传给下载的 `AbortSignal`，之后的迟到结果不能改状态，也不能触发 `onReady` / `onStatusChange`。
  - `getPublicStatus()` 始终返回冻结对象 `{ state: 'ready' | 'preparing' | 'offline', engine: 'kokoro-82m', license: 'Apache-2.0' }`，不带错误信息、堆栈、路径或下载 URL。`subscribe(fn)` 与 `onStatusChange` 只在状态变化时收到同一份脱敏快照。监听器抛错或返回被拒绝的 Promise 会被吞掉。
  - 尝试次数等诊断只通过单独的 `getDiagnostics()` 暴露，不进入公开状态。
- `focus-tiger/desktop/systemTts/neuralTtsSilentBootstrap.test.js`：13 条定向单测，覆盖公开状态脱敏、已就绪快路径、首次静默下载、退避递增与上限、重试耗尽后停止、手动重试、进行中不重复下载、释放时中止与抑制迟到回调、监听器异常。

## 说明

- 现有 `ensureNeuralTtsModelsReady` 尚不接收 `AbortSignal`；协调器仍传入 `signal`，并在自身一侧保证释放后的迟到结果被忽略。存储层若日后支持中止，可直接生效。
- 退避使用模块内内存状态，不新增 `localStorage` 键。

## 未改动

`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`ttsProvider.js`、`neuralTtsModelStore.js`、`kokoroUtilityClient.js`、`kokoroOnnxEngine.js`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。本切片只新增 3 个文件。

## 验证

`desktop/systemTts/*.test.js` 在 Node 24 与 Node 20 定向运行；仓库门禁与 `check:bundle-prepush` 见交付记录。未做 Mac 真机下载验收。
