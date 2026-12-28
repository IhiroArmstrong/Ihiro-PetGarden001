# Kokoro-82M 桌面主进程接线（feat/kokoro-neural-tts-main-wiring）

- 日期：2026-12-28（北京时间）
- 分支：`feat/kokoro-neural-tts-main-wiring`
- 基准：`origin/develop` = `46e266695`
- 状态：待人工验收（不标已验）。真实模型下载、utility process 与 Kokoro 朗读留给 macOS Electron 真机验收。

## 改动

| 文件 | 内容 |
|---|---|
| `desktop/systemTts/createDesktopNeuralTtsRuntime.js`（新增） | 薄装配模块 `createDesktopNeuralTtsRuntime(options)`。默认只读复用 `neuralTtsSilentBootstrap.js`（`createNeuralTtsSilentBootstrap`）、`kokoroUtilityClient.js`（`createKokoroUtilityClient`，即 `ttsProvider` 期望的 `neuralEngine` 契约）与 `neuralTtsModelStore.js`；`createBootstrap` / `startBootstrap`、`createWorkerHost`、`createModelStore`、`emitNeuralAudio`、`logger` 均可注入。`start()` 后台静默检查/拉取模型到 `modelsDir`，下载带 `AbortSignal`。模型校验通过后 `onReady` 调 `notifyModelsReady` 启动 worker，下一次朗读热切到 Kokoro-82M。worker 的 `playAudio` 把 24 kHz PCM + RMS 包络整理为 `{ utteranceId, pcm, sampleRate, rmsEnvelope, envelopeWindowMs, durationMs, locale, voiceId, done, cancelled }` 经 `emitNeuralAudio` 推送。`getNeuralTtsStatus()` 只返回脱敏 `{ state: ready \| preparing \| offline, engine: 'Kokoro-82M', license: 'Apache-2.0' }`：模型未就绪跟随 bootstrap 状态（未启动时为 preparing）；模型就绪但 worker 仍在启动为 preparing；worker 初始化失败/降级为 offline。暴露的 `neuralEngine.isReady()` 仅在模型就绪且 worker 就绪时为 true，否则 `ttsProvider` 继续走 `macos-speech-helper`。`bindEmitNeuralAudio(fn)` 对应 `attachSystemTtsIpc` 的 `onNeuralAudioReady`。`dispose()` 幂等：abort 运行时与重试的 AbortController、`bootstrap.dispose()`、`host.stop()`、`host.dispose()`，全部 try/catch。 |
| `desktop/main.js`（薄接线） | 仅在产品路径（非 system TTS / voice input 探针模式）的 `attachSystemTtsIpc` 前创建 `neuralTtsRuntime = createDesktopNeuralTtsRuntime({ modelsDir: path.join(app.getPath('userData'), 'models', 'tts') })`（创建失败置 null，保持原行为）；向 `attachSystemTtsIpc` 传入 `neuralEngine`、`getNeuralTtsStatus`、`onNeuralAudioReady: bindEmitNeuralAudio`；随后 `setTimeout(..., 0).unref()` 低优先级启动 `start()` 并吞掉 rejection；`before-quit` 中安全 `dispose()`。 |
| `desktop/mainNeuralTtsWiring.test.js`（新增） | 13 例：初始 preparing 且回落 helper、下载完成后热切并推送 24 kHz PCM + RMS 包络；已校验模型不重复下载；经 `attachSystemTtsIpc` 的状态查询与 `desktop:system-tts-neural-audio` 推送（JA 用 `jf_alpha`）；离线下载失败、worker 初始化失败、worker 创建抛错、bootstrap 工厂抛错均静默降级；PCM 形状归一；dispose 中止在途下载、释放 worker、幂等、容忍 dispose 抛错；`main.js` 源码接线守卫 3 例。 |
| `docs/issue-entries/feat-kokoro-neural-tts-main-wiring.md`（新增） | 本记录。 |

未改 `preload.js`、`desktop/package.json`、既有 `desktop/systemTts/*`、`src/ui/*`、`ISSUE_LEDGER.md`、`localeSliceModules.js`。

## 命名说明

任务描述中的 `kokoroSilentBootstrap` / `kokoroWorkerHost` 在 `46e266695` 实际合入名为 `neuralTtsSilentBootstrap.js`（`createNeuralTtsSilentBootstrap`）与 `kokoroUtilityClient.js`（`createKokoroUtilityClient`），本刀按实际导出只读复用。
