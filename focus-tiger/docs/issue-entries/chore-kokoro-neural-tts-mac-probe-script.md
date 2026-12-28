---
ledger: 首包 · Mac 真机验收 #09 前置：Kokoro-82M 真机自检探针脚本
kind: progress
status: 待合入
updated: 2026-12-28
---

# chore/kokoro-neural-tts-mac-probe-script（2026-12-28，Asia/Shanghai）

分支 `chore/kokoro-neural-tts-mac-probe-script`，基线 `origin/develop` `9f6eef9b9`。为首包 Mac 真机验收 #09 新增一个短命、自清理的 Kokoro-82M 神经 TTS 自检探针脚本。纯新增 3 个文件。未 push、未开 PR、未标已验。

## 改动

| 文件 | 内容 |
|---|---|
| `desktop/scripts/neural-tts-mac-probe.js`（新增） | 导出 `parseProbeArgs(argv)`、`inspectModelAssets(modelsDir)`、`runNeuralTtsMacProbe(options)`、`formatProbeSummary(result)`、`main(argv)`，直接运行时作为 CLI 入口。参数：`--dry-run`（只做静态模型/manifest 检查与运行时探测，不推理，退出码 0）、`--models-dir <path>`（默认 `~/Library/Application Support/Samatia/models/tts`）、`--out <summary.json>`（递归建目录后写入结构化 JSON）。检查：模型目录、`model_q8f16.onnx`、`voices/bf_emma.bin`、`voices/jf_alpha.bin`、`manifest.json` 是否存在且非空，manifest 能否解析为 JSON 对象（文件名取自已合入的 `neuralTtsModelStore.js`，音色取自 `neuralTtsConfig.js`）；`onnxruntime-node` 通过动态 `import` 探测，不可用记 `onnx_runtime_unavailable`；非 dry-run 且模型与运行时就绪时，经注入的 `createEngine` 或动态 `import('../systemTts/kokoroOnnxEngine.js')` 创建引擎，在 `try/finally` 中 `dispose()`，分别合成一句 EN（`bf_emma`）与 JA（`jf_alpha`），记录 `latencyMs` / `firstChunkLatencyMs`、`sampleRate`、`pcmSampleCount`、`rmsPeak`（优先取 `rmsEnvelope` 峰值，否则按 25 ms 窗口从 PCM 计算）。引擎未合入记 `kokoro_engine_unavailable`，创建失败记 `engine_create_failed`，合成失败或抛错记结构化 `reason`，不抛未捕获异常。stdout 打印 4–5 行汇总。dry-run 退出 0；live 全部成功退出 0，降级或缺失退出 1；参数错误退出 2。支持注入 `checkOnnxRuntime` / `createEngine` / `now`。 |
| `desktop/scripts/neural-tts-mac-probe.test.js`（新增） | 13 例：参数解析；dry-run 函数模式与 CLI（退出 0、3–5 行汇总、跳过推理、`--out` 落盘）；live 缺失模型目录与损坏 manifest 的结构化降级；完整模拟模型目录 + mock 运行时与引擎，校验 EN/JA 基准指标、`dispose()` 调用、`--out` JSON；无包络时从 PCM 计算 RMS 峰值；运行时不可用、引擎缺失、引擎抛错、引擎创建失败的结构化降级；CLI 参数错误退出 2。 |
| `docs/issue-entries/chore-kokoro-neural-tts-mac-probe-script.md`（新增） | 本记录。 |

## 说明

- Slice 2b `kokoroOnnxEngine.js` 在基线 `9f6eef9b9` 尚未合入，因此脚本不静态 import 它，只在需要推理时动态加载；未合入时给出 `kokoro_engine_unavailable`。
- 本机（Linux 共享电脑）没有 `onnxruntime-node`，也没有模型文件，CLI 实跑只验证了 dry-run 与降级路径；真实 EN/JA 合成基准需在 Armstrong 的 Mac 真机上、模型下载完成后运行。
- 探针只检查文件存在与非空、manifest 可解析，不做 SHA256 校验；完整性校验仍由 `neuralTtsModelStore.js` 的 `getModelReadiness()` 负责。

## 未改动

`desktop/package.json`、`desktop/main.js`、`desktop/preload.js`、`desktop/systemTts/*`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- Node 24.24.0 与 Node 20.20.2：`node --test desktop/scripts/neural-tts-mac-probe.test.js` 13/13 通过；`--dry-run` 实跑退出 0，输出 4 行汇总。
