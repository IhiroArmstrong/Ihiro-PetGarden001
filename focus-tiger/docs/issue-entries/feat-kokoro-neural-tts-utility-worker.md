# Kokoro-82M 神经 TTS · Slice 2c：Electron Utility Process 后台隔离 Worker 与 ttsProvider 热切适配器

- 日期：2026-12-28（北京时间）
- 分支：`feat/kokoro-neural-tts-utility-worker`
- 基准：`origin/develop` = `df954ce00`
- 背景：Slice 1a 已在 `ttsProvider.js` 留出可插拔 `neuralEngine` 契约（`isReady` / `getStatus` / `speak` / `stop`），模型下载并 SHA256 校验前走 `macos-speech-helper`，就绪后热切。本切片补上主进程与 Utility Process 之间的隔离 Worker 与适配器。
- 状态：待人工验收（不标已验）。未 push、未开 PR。

## 改动（仅新增 4 个文件，未修改任何既有文件）

| 文件 | 内容 |
|---|---|
| `focus-tiger/desktop/systemTts/kokoroUtilityWorker.js` | Utility Process 消息循环。入站 `init` / `speak` / `stop` / `status` / `dispose`，出站 `init-result` / `ready` / `speak-start` / `speak-result` / `speak-error` / `speak-cancelled` / `status-result` / `disposed`。引擎通过可注入 `engineFactory` / `synthesize` 解耦，或在 `init` 时按可配置路径懒加载；模块缺失时回 `init-result ok:false`，不崩溃。`stop` 取消当前请求，之后才完成的合成结果直接丢弃。导出 `createKokoroUtilityWorkerHandler({ port, ... })` 便于在 Node 内测试；仅当 `process.parentPort` 存在且本文件是入口脚本时才自动启动。合成结果统一为 PCM/WAV + sampleRate + 25ms RMS 包络 + durationMs。 |
| `focus-tiger/desktop/systemTts/kokoroUtilityClient.js` | 主进程适配器，实现 `ttsProvider.js` 的 `neuralEngine` 契约。`isReady()` 只在模型已校验、Worker 存活且初始化完成、未降级时为真，且永不抛错。`speak()` 带单次超时（默认 15000ms，含播放阶段），失败一律 resolve `{ ok:false, phase:'error', fallback:true }`，由 provider 在同一会话回退 `macos-speech-helper`。超时、Worker 异常退出、fork 失败或 IPC 失败都会清理计时器、终止 Worker 并标记降级。`notifyModelsReady()` / `refreshStatus()` 负责懒 fork + init 与受控恢复；连续失败达到上限（默认 3）后触发 crash-loop 保护，不再反复 fork。`stop()` 取消在途合成与播放，过期回复不再触发 `onDone`。`dispose()` 关闭 Worker、清计时器并结算在途请求。可选注入 `playAudio`。`forkUtilityProcess` 可注入，默认懒加载 Electron `utilityProcess.fork`。 |
| `focus-tiger/desktop/systemTts/kokoroUtilityClient.test.js` | 用可注入的 fake `forkUtilityProcess`（桥接真实 Worker handler 或直接说协议）覆盖：与真实 `createTtsProvider` 的契约集成（就绪走神经、未就绪/超时/崩溃/合成错误回退 helper）、正常合成、`stop()` 取消且不触发过期回调、超时降级与恢复、崩溃降级且无 unhandled rejection、crash-loop 保护、热切、`dispose()`、SHA256 未通过不热切。 |
| `focus-tiger/docs/issue-entries/feat-kokoro-neural-tts-utility-worker.md` | 本记录。 |

## 未改动

`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`desktop/trayPolicy.js`、`ttsProvider.js`、`kokoroOnnxEngine.js`（并行开发中，本切片不硬 import）、`ISSUE_LEDGER.md`、locale 文件。尚未把适配器接进 `main.js`，音频播放由后续接线通过 `playAudio` 注入。

## 验证

`desktop/systemTts/*.test.js` 在 Node 24 与 Node 20 定向运行；仓库门禁与 `bundle:pack` 见出包回执。未做 Mac 真机听感验收。
