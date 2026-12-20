---
id: feat-yin-lip-sync-3frame-speech-wiring
kind: feature
status: 刀 2 已实现（待合入 + 人工验收）
updated: 2026-12-21
---

Yin Lip Sync 方案 A（3 帧同构嘴型图闭口/微张/半张）前端刀 2 接线记录：

- **素材落位**：将 3 张 1056×864 RGBA 同构透明底帧放入 `focus-tiger/public/sprites/tiger-cub/monk-robe-default/speak-lip-sync/{closed,slight,half}.png`。
- **纯函数与控制器**：新增 `src/character/yinLipSyncRange.js`（`parseSpeakRangeLine`、`mapSpeakRangeToMouthShape`、`shouldAcceptRangeEvent` 95ms 防抖）与 `src/character/yinLipSyncController.js`（预加载 3 帧、订阅 `getSystemTtsBridge().onStatus` 与可选 `onRange`、speaking 时于 `#sprite-stage` 1:1 叠放说话层并临时隐藏底图避免夜睡/眨眼重影、停顿 >180ms 自动回闭口、`done`/`error`/`idle`/`stop` 立即清理恢复 Idle、严格遵守静音不动与 `prefers-reduced-motion: reduce` 静态睁眼闭口、`onRange` 缺席时优雅降级）。
- **产品壳接线**：通过 `src/character/yinLipSyncBootstrap.js` 在 `index.html` 启动，零修改 `src/main.js`（行数不变），与刀 1（`desktop/**`、`src/core/systemTtsBridge.js`）及主账本零重叠。
