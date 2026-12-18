---
ledger: Wave 12-H · Toast / 通知 / 备份 / 快捷 UI 运行时生命周期与交互边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/toast-notification-backup-shortcut-ui-boundaries

## 本支

基线 `87faf838`。体检 10 个 UI 文件，修复 3 个文件中的明确 P1（浏览器禁用站点数据时读取 `localStorage` 本身抛 `SecurityError`）：

- `secondaryMenuFavoriteHeart.js`：`ctx.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)` 在 `ctx.storage` 为 `null` 或省略时回读 `localStorage` 抛 `SecurityError`，收藏心形挂载失败。改为文件末尾的 `readDefaultLocalStorageOrNull()` 安全降级为 `null`（`menuFavoritesStore` 对 `null` 已容忍）。
- `CoPracticeContinueSlotChrome.js`：构造时默认 `localStorage` 同样抛 `SecurityError`，共修继续槽位初始化失败。同上安全降级；下游 `resolveCoPracticeContinueSlot(null)` 内部 `resolveStore` 已有 try/catch。
- `reflectionHealthShortcutMount.js`：`syncReflectionHealthShortcut` 在 `storage` 为 `null`（默认值，`TigerReflectionMoment` 调用时不传）时用 `??` 回读 `globalThis.localStorage` 抛 `SecurityError`，导致 `TigerReflectionMoment.open()` 在此处中断。同上安全降级。

为保持已有行号不漂移，三处替换均用注释行补齐原行数，辅助函数追加在文件末尾。

未改（无明确 P0/P1）：`homeChromeClearance.js`、`TransitionMomentTriggerUI.js`、`InAppNotificationEntryChrome.js`、`daily-wisdom.js`、`VoiceCommandUndoToast.js`、`preferenceBackupPanels.js`、`eveningPracticeFactsControls.js`。

P2 备注：
- `VoiceCommandUndoToast.js` 无 `destroy()`，未提供移除节点/清定时器入口；`hide()` 重复调用会叠加 fade 定时器，但回调检查 `opacity === '0'`，重新 `show()` 后不会误隐藏（已用回归测试覆盖）。
- `TransitionMomentTriggerUI.js` / `InAppNotificationEntryChrome.js` / `CoPracticeContinueSlotChrome.js` 订阅 `onLocaleChange`，均有 `destroy()` 退订；`daily-wisdom.js` 在 `disconnectedCallback` 退订。
- `eveningPracticeFactsControls.js` 已对 `getStorage` 与默认 `localStorage` 做 try/catch。
- 白名单外：`NarrowIdleShell.js` / `WideIdleMoreMenu.js` 在调用 `attachSecondaryMenuFavoriteHeart` 之前自行无保护读取 `localStorage`，禁用站点数据时菜单渲染仍会先抛错；`TigerReflectionMoment.js` `_mountBrandTaglineIfNeeded()` 在健康快捷挂载之后仍无保护读取 `localStorage`，因此禁用站点数据时反思卡 `open()` 仍会抛 `SecurityError`（健康快捷宿主此时已挂载）；`main.js` 启动更早处读取 `localStorage`，页面仍打印「初始化失败: SecurityError」。

## 验证

- 相关单测：基线 11 文件 55/55 → 修后 12 文件 58/58（新增 `src/ui/toastNotificationBackupShortcutUiBoundaries.test.js` 3 条，Playwright + Vite 实测；新增测试在基线源码上为 2/3，禁用存储用例失败，修复后 3/3）。
- `audit:entry-signal-lint` OK（title baseline 26）；`docs:check` OK（generation-gate drift=0）；`npm run build` 通过。

## 仍须

- 人工验收；未标已验。
- 未改 `ISSUE_LEDGER.md` 已有行。
