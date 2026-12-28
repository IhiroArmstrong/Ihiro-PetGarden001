---
ledger: 首包 · 阿寅离线神经 TTS 存储层 AbortSignal 中止与半成品清理
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/neural-tts-model-store-abort-signal（2026-12-28，Asia/Shanghai）

分支 `feat/neural-tts-model-store-abort-signal`，基线 `origin/develop` `df954ce00`。为模型存储层补上可选 `AbortSignal`，让静默下载协调器在 `dispose()` 时能立刻中断飞行中的下载，并清掉半成品。未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/desktop/systemTts/neuralTtsModelStore.js`：`downloadAssetAtomic` 与 `ensureNeuralTtsModelsReady` 接受可选 `signal`。
  - 调用前已中止：不发请求、不建目录、不写临时文件，直接返回结构化取消结果。`downloadAssetAtomic` 返回 `{ ok: false, aborted: true, status: 'aborted', relativePath, reason: 'aborted', retryable: false }`；`ensureNeuralTtsModelsReady` 返回既有就绪结构并覆盖为 `{ ok: false, ready: false, aborted: true, status: 'aborted', reason: 'aborted' }`。不抛异常。
  - 下载中途中止：`signal` 传给 `fetch`；即使自定义 `fetchImpl` 忽略 signal，也会在 abort 事件上立刻结束等待。流式写入通过 `pipeline(..., { signal })` 中断并关闭写入流，随后删除 `<asset>.part`，不把半成品 rename 到最终路径，也不改动已有的最终文件。取消不进入重试；重试等待期间中止会提前结束等待。abort 监听在 `finally` 中移除。
  - `ensureNeuralTtsModelsReady` 把 `signal` 传给每个资产的下载；每个资产开始前检查是否已中止，因此资产 1 中止后不会开始资产 2；写 `manifest.json` 前再检查一次。
  - 未传 `signal` 的调用方行为不变。新增状态常量 `NEURAL_TTS_STORE_STATUS.ABORTED = 'aborted'`，既有状态值不变。
- `focus-tiger/desktop/systemTts/neuralTtsModelStore.test.js`：预中止的单资产下载与整组准备、流式写入中途中止并清理 `.part`、fetch 挂起且忽略 signal 时中止、替换下载中止后保留已有最终文件、整组准备在循环中途中止且不请求后续资产、带未中止 signal 的正常路径。

## 未改动

`neuralTtsSilentBootstrap.js`、`kokoroOnnxEngine.js`、`kokoroUtilityClient.js`、`desktop/main.js`、`ISSUE_LEDGER.md` 及其它任何文件。

## 验证

`desktop/systemTts/*.test.js` 在 Node v24.24.0 与 Node v20.20.2 定向运行，65/65 通过（其中 `neuralTtsModelStore.test.js` 20 条）。未做 Mac 真机下载验收。
