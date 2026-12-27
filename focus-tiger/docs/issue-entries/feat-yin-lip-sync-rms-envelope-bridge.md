# 阿寅离线神经 TTS · Slice 1b：RMS 包络驱动三帧嘴型（feat/yin-lip-sync-rms-envelope-bridge）

- 日期：2026-12-27（北京时间）
- 分支：`feat/yin-lip-sync-rms-envelope-bridge`
- 基准：`origin/develop` = `ef0f4f71d`
- 背景：Armstrong 2026-12-27 12:57 拍板，阿寅改用 Kokoro-82M 本地离线神经 TTS（24 kHz Float32 PCM），嘴型同步改为按真实声学 RMS 振幅包络驱动现有三帧叠层（closed / slight / half），并保留既有 `onRange` 降级路径。
- 状态：待人工验收（不标已验）。

## 改动

| 文件 | 内容 |
|---|---|
| `src/character/yinLipSyncEnvelope.js`（新增） | 纯函数：按 25ms 窗口（可配）计算 RMS；按 `silenceThreshold` / `slightThreshold` / `halfThreshold` 映射 closed / slight / half；连续静音严格超过 200ms（可配 `pauseCloseMs`）才回到 closed，≤200ms 的微弱下探保持下探前的嘴型；`sampleYinLipSyncEnvelopeAtMs` / `sampleYinLipSyncEnvelopeAtSec` 按时间戳取帧，空值、NaN、起点之前、终点之后一律返回 closed，不抛错；`planYinLipSyncEnvelopeCues` 生成满足 95ms 防抖的切换时间点，并在音频结束时回到 closed。默认采样率 24 kHz，任意正采样率可用。 |
| `src/character/yinLipSyncController.js` | 新增可选方法 `feedEnvelope(envelopeOrPcm, { timeMs \| timeSec })`、`startEnvelopePlayback(envelopeOrPcm, options)`、`stopEnvelopePlayback()`；`getState()` 增加 `envelopeActive`。包络播放期间不启用 210ms 节奏降级与停顿闭合计时；沿用既有 95ms 防抖与 `prefers-reduced-motion` 静帧（closed）。`stop()` / `dispose()` / 结束状态经 `exitSpeaking` 清理包络计时器并回到 closed。真正的 `onRange` 事件会接管嘴型并结束包络播放。既有方法签名与 `onRange` / 210ms 降级逻辑不变。 |
| `src/character/yinLipSyncEnvelope.test.js`（新增） | 17 例：静音→closed、中能量→slight、高能量→half、可配阈值、>200ms 停顿回 closed 与微下探保持、16/24/48 kHz、非法/空/NaN 不抛错、ms 与 sec 时间戳查询及边界、防抖切换计划、控制器包络播放、原始 PCM 输入、feedEnvelope 防抖、reduced-motion、stop/结束/dispose 清理、onRange + 210ms 降级兼容、onRange 接管。 |

未改 `focus-tiger/desktop/systemTts/*`、任何 locale 文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。本切片只提供桥接能力，不接线到具体 TTS 播放器。

## 验证

- Node 24.24.0 与 Node 20.20.2：`yinLipSyncEnvelope.test.js` 及既有 `yinLipSync*.test.js`、`spriteFitZoomCloakAndLipSyncEdgeGuard.test.js` 共 78/78 通过。
