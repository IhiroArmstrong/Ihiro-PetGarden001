# T142 · Kokoro-82M 冷启动语音优雅降级 + RetentionTelemetry 本地脱敏 JSON 一键导出

- 线：T142（阶段 0 P0，90 天 pre-mortem 行动计划）
- 分支：`feat/t142-kokoro-cold-start-fallback-and-telemetry-export`
- 基线：`origin/develop` `19cf76ab6`
- 状态：已实现并本地验证；未标已验，待 Armstrong 验收。

## Part A · Kokoro-82M 未就绪时不降级到机械音

- 现状：桌面 `ttsProvider.speak` 在 Kokoro-82M 未就绪时回落到 `macos-speech-helper`，新用户选了 `With Yin's voice` 后首次听到的可能是机械系统音。
- 改动：在渲染层唯一出口 `speakSystemTts`（`src/core/systemTtsBridge.js`）加只读神经语音就绪闸门：
  - 桌面壳没有 `getNeuralTtsStatus`（Web、旧桌面版、未 mock 的既有测试）：闸门不生效，行为不变。
  - 状态为 `preparing` / `offline` / 无法识别：不调用桌面桥，也不走 `speechSynthesis`，返回 `false`，记录结构化结果 `{ ok: false, spoken: false, reason: 'neural-tts-preparing' | 'neural-tts-offline', gentleSilentFallback: true }`（`getLastSystemTtsSpeakOutcome()`）。
  - 异步 IPC 状态尚未采样：本次保持温和静音并采样；模块加载时若存在该 API 会预先采样一次。
  - 每次请求都会重新采样，Kokoro 变为 `ready` 后下一次发言即正常走神经语音，无需重启。
  - T139 全局静音 / 冷启动选择闸门先于本闸门执行，`Silent` 时即使 Kokoro 就绪也 100% 不出声。
- 未改 `desktop/` 主进程 provider，未碰 `coldStartSixtySecondStarter*`、`yinDailySceneVoiceWiring.js`。

## Part B · 脱敏统计 JSON 一键导出

- `src/core/RetentionTelemetry.js` 新增 `buildSanitizedRetentionTelemetryExport(storage, opts)`、`buildSanitizedRetentionTelemetryExportJson`、`exportSanitizedRetentionTelemetryJson`（仅本地下载）。
- 五个 Day-7 种子营维度：
  1. 首练完成：`firstPracticeCompletion`
  2. 模型下载完成：`modelDownloadCompletion`（渲染层没有持久化的下载完成计数，用本地 AI 试用使用次数作为本地代理指标）
  3. D1/D3/D7/D30 留存：`retention`
  4. 行动桥点击率：`actionBridge`（为此在同一留存存储键内新增 `bridge` 聚合计数 shown/accepted/declined，不新增 localStorage key）
  5. 付费墙触发：`paywallTrigger`（本地意愿漏斗 support_open / checkout_* 计数）
- 隐私红线：只写白名单数字、布尔和固定字符串；含 `schema`、`exportedOnUtc`（日级）、`privacy: 'local-only-no-pii-no-text'`；不导出事件明细、source、时间戳、任何日记 / Confide / Thought Drop 文本；无 fetch / 上传；只在用户点击按钮时下载。
- `src/ui/LocalPracticeDataUI.js` 导出卡片内新增次按钮「Export anonymized practice stats (JSON)」，使用共享暖米毛玻璃次按钮 token，JA 短语断行，点击后显示温和状态行。
- 三语文案：`src/locales/slices/t142-kokoro-fallback-telemetry-export.json`。未改冻结 locale JSON，未提交 `localeSliceModules.js`。

## 测试

- 新增 `src/core/t142KokoroFallbackAndTelemetryExport.test.js`。
