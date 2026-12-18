---
ledger: Wave 5 - B（P0 #2）375 窄屏 Messages 打开时收起 Sit options 抽屉并隐藏首页前景
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-messages-hide-home-ctas-and-sheet：375 窄屏打开 Messages 收起抽屉并消除首页按钮/标语穿透

- 基线：`origin/develop`（`87faf838b6a380f737643134c88e61434076db81`）
- 改动隔离：仅改动 `focus-tiger/src/ui/NarrowIdleShell.js`、新建单测 `focus-tiger/src/ui/narrowIdleShellMessagesHideHomeCtas.test.js` 与本旁路记录；未触碰 `homeLayoutV2ResponsiveZIndexFix.js`、`PracticeMarksPanelUI.js`、`PracticeStudyFirstSitInviteUI.js`、`WideIdleMoreMenu.js`、`ISSUE_LEDGER.md`。
- 锁定口径 / `visibilityContractRegistry.js`：无冲突；仅在 `Messages` 打开期间隐藏窄屏首页底部前景，关闭后立即恢复 `idle-narrow-three-home-balls` 等默认可见态。

## 根因与改动

1. `#ft-narrow-in-app-notifications-row` 挂载在 `NarrowIdleShell` 的 `this.notificationsEntrySlot`（与 `this.listEl` 同级），点击事件未经过 `this.listEl` 的 `closeSheet()` 监听；补充 `this.notificationsEntrySlot` 点击代理，点击 `#ft-narrow-in-app-notifications-row` 时同步调用 `this.closeSheet()` 收起 `Sit options` 抽屉。
2. `#in-app-notification-center-panel` 位于 `#ui-overlay`（z10），而 `.ft-narrow-idle-shell` 位于 `body`（z30）；抽屉收起后 `.ft-narrow-home-ctas` 及其固定定位子元素（`#ft-narrow-home-idle-greeting`「Whenever you are ready.」、`#ft-narrow-home-begin-practice`「Begin Practice」、三颗快捷球）与 `.ft-narrow-grabber` 立即重新显形并穿透叠压在 `Messages` 列表文字上。
3. 在 `NarrowIdleShell.js` 样式中新增基于 `body.ft-home-v2-inbox-open` 与 `body:has(#in-app-notification-center-panel.is-open:not([hidden]))` 的联动隐藏规则（不引入任何裸 `z-index` 数字），在 `Messages` 打开时隐藏 `.ft-narrow-home-ctas`、`#ft-narrow-home-begin-practice`、`#ft-narrow-home-idle-greeting` 与 `.ft-narrow-grabber`（覆盖从 `Sit options` 与顶栏铃铛两种入口打开），关闭 `Messages` 后完整恢复。

## 本地校验

- 相关单测（`narrowIdleShellMessagesHideHomeCtas.test.js` 等 5 个文件）：25/25 通过。
- `npm run check:z-index`、`npm run check:z-index-literals`、`npm run check:z-index-tokens`：全部通过（0 裸 z-index 命中）。
- `node scripts/audit-entry-signal-lint.js`、`npm run docs:check`、`npm run build`：全部通过。

## 模拟鼠标点击核图结论（`http://127.0.0.1:5205/?product=1`，2026-12-18 UTC+8）

截图目录：`/workspace/verify-375-messages-hide-home-ctas-and-sheet/`（`01`–`08` 共 8 张均已逐张 `Read` 核图，0 console error / 0 pageerror）。

1. **是否发现 bug**：未发现本刀相关 bug。`375×812` 点 `⚙` 打开 `Sit options` → 点 `#ft-narrow-in-app-notifications-row` 打开 `Messages` 时，抽屉同步收起（`is-sheet-open=false`、`aria-hidden="true"`），`Whenever you are ready.` / `Begin Practice` / 三颗快捷球 / 底部 grabber 全部隐藏，关闭 `Messages` 后首页完整恢复可见可点；从顶栏展开铃铛打开/关闭 `Messages` 行为一致。
2. **体验问题**：打开与关闭 `Messages` 路径顺畅、切换无残留遮挡，未发现新的交互体验缺陷。
3. **宽窄屏 UI 排版与样式问题**：`375×812` 下 `Messages` 标题、`Mark all read`、`×`、空态文案及 12 条 `QUIET THESE KINDS` 勾选行均清晰可读，无任何首页按钮/标语穿透叠压；`1280×800` 桌面宽屏首页与 `Messages` 开关无回归。（注：首屏瞬态语录气泡「Whatever kind of day it is, Yin is right here with you.」在 `Messages` 上缘后方可见，属既有的他线气泡层，不在本刀范围。）
4. **总体是否可接受**：**可接受**（注：**模拟浏览器测试不等于账本人工验收已通过**，当前状态保持「跟进中」，待人工验收确认）。
