---
ledger: Yin Lip Sync · System TTS 朗读中实时推送 speaking 状态
kind: progress
status: 待推送开 PR
updated: 2026-12-21
---

分支 `fix/yin-lip-sync-emit-speaking-status`，基线 `origin/develop` `d14f5b56a`。

## 根因
- `desktop/systemTts/systemTtsIpc.js` 的 `desktop:system-tts-speak` handler 只在 `await provider.speak(...)` 返回后 `emitStatus()`，朗读期间渲染进程收不到 `{ status: 'speaking' }`。
- `src/character/yinLipSyncController.js` 的 `handleRange()` 在 `!speaking` 时直接丢弃 range，因此桌面端 Yin 说话时嘴不动。

## 修复
- `desktop/systemTts/ttsProvider.js`：`createTtsProvider` 新增可选 `onStatus`；`status = 'speaking'` 后、调用 `startSpeakFn` 前立即通知（严格早于首个 range）；出错、读完（`done`）、`stop()` 结束时通知；同一状态不重复推送（`stop()` 与 `speak()` 同时结算只推一次），新会话开始时重置以便再次推 `speaking`；被新会话打断时的瞬时 `idle` 不推送；回调异常隔离；不传 `onStatus` 行为不变。
- `desktop/systemTts/systemTtsIpc.js`：`createTtsProvider({ onRange: emitRange, onStatus: emitStatus })`；`emitStatus(snapshot)` 有 snapshot 时直接转发，无参时回退 `provider.snapshot()`；各 handler 末尾原有 `emitStatus()` 保留。
- 终态沿用 provider 既有语义 `done` / `error`（成功结束不是 `idle`），嘴型控制器的结束状态集合已包含 `done`。

## 测试
- `ttsProvider.test.js` 新增 onStatus 6 条：speaking 早于 startSpeak 与首个 range、stop 去重、出错、打断后再推 speaking、抛错隔离、不传向后兼容。
- `systemTtsRangeChannel.test.js` 新增 2 条真实执行级 IPC 回归（子进程 mock 原生模块）：朗读中先收到 `status:speaking`，顺序为 speaking → range → done；失败时 speaking → error。
- 未标已验，待 Armstrong 在真 Mac 桌面端复验嘴型。
