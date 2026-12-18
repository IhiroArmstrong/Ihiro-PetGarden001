---
ledger: Wave 11-O 每日禅语 / 呼吸伴侣偏好 / 变现漏斗 / 临在场摘要与临在场会话存储边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-O · 禅语 / 呼吸偏好 / 变现漏斗 / 临在场存储边界修复

不改 [ISSUE_LEDGER.md](../ISSUE_LEDGER.md) 已有行。本支 `fix/quote-breath-funnel-presence-storage-boundaries` 基于 `87faf838b6a380f737643134c88e61434076db81`。

## 范围调整

原 Wave 11-O 白名单 8 个文件；碰撞核对（32 个 `/workspace/*.tar`、按 SHA-256 去重后 94 个唯一 bundle、3 个在途 worktree）发现 3 个文件已被其他未合并 bundle 改动：

- `practiceBackup/practiceBackupLocalIo.js`、`icsReminderExport.js` ← `fix/practice-backup-integrity-and-ics-hardening`
- `innerMirror/innerMirrorStore.js` ← `fix/ritual-mirror-maint-safety-hardening`

经统筹决定剔除这 3 个文件，本刀只体检以下 5 个零交集文件：

1. `focus-tiger/src/core/dailyZenQuote.js`
2. `focus-tiger/src/core/stableBreathCompanionPrefs.js`
3. `focus-tiger/src/core/monetizationIntentFunnel.js`
4. `focus-tiger/src/core/sessionPresenceSummary.js`
5. `focus-tiger/src/effects/presence-field/presenceFieldSession.js`

## 修复范围（2 个文件，3 个干净文件未改）

1. `focus-tiger/src/core/monetizationIntentFunnel.js`（P1）
   - `record()` 与 `normalizeMonetizationFunnelState()` 的 track 白名单仍停留在 `tea | sanctuary | membership`，而 `MONETIZATION_TRACKS` 与生产调用方（`main.js` 的 `checkoutComplete('pro' | 'companion-addon')`、`SupportYinModalUI` 的 `supportCta(kind)` / `checkoutStart(kind)`）已包含 `pro` 与 `companion-addon`。结果是这两条付费轨道的事件被存成 `track: null`，且不累加 `name:pro` / `name:companion-addon` 计数。
   - 改为按 `MONETIZATION_TRACKS` 归一（`normalizeMonetizationTrack`），未知 track 仍归为 `null`；`tea` / `sanctuary` / `membership` 行为不变。
2. `focus-tiger/src/effects/presence-field/presenceFieldSession.js`（P1）
   - 构造函数在未传 `storage` 时直接读取 `globalThis.localStorage`，隐私模式 / 受限 iframe 下 getter 抛 `SecurityError` 会使构造失败。改为经 `readDefaultStorage()` try/catch 降级为 `null`（此时视为未启用，除非 query 强制开启）。显式传入 `storage` 的行为不变。

未改干净文件：

- `dailyZenQuote.js`：默认存储已 try/catch；读写均捕获异常；损坏 / 数组 JSON 因 `dateKey`/`key` 类型检查而降级；下载正常路径会 `revokeObjectURL`。P2：`a.click()` 抛错时 object URL 不会 revoke；背景图加载无超时。
- `stableBreathCompanionPrefs.js`：默认存储已 try/catch；持久化委托给 `stablePrefsStore` 的安全读写与归一化。
- `sessionPresenceSummary.js`：默认存储已 try/catch；损坏 / 非数组 ring 读为空。P2：ring 中的非对象脏元素会被原样保留（最多 40 条）；`pauseCount` 为 `Infinity` 时不会被归零。

范围外备注：`main.js` 在调用 `new PresenceFieldSession({ storage: typeof localStorage !== 'undefined' ? localStorage : null })` 之前就会先求值 `localStorage`，且 `typeof localStorage` 在 getter 抛错时同样会抛 `SecurityError`。该调用点不在本刀白名单内，未改；因此启动路径上的同类风险仍需另行处理。

## 验证记录

- 相关单测（基线 10 文件 91/91 → 修后 11 文件 105/105，含新增 `src/core/quoteBreathFunnelPresenceStorageBoundaries.wave11o.test.js` 14 条）。
- `npm run audit:entry-signal-lint`、`npm run docs:check`、`npm run build` 结果见交付回报（构建产物 `dist/` 验证后清理）。
