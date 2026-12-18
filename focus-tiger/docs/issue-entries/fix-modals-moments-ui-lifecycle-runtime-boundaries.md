---
ledger: Wave 12-C · 核心弹窗/时刻 UI 组件运行时生命周期与交互边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/modals-moments-ui-lifecycle-runtime-boundaries · 核心弹窗/时刻 UI 生命周期与交互边界

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。不能标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：`87faf838b6a380f737643134c88e61434076db81`。

## 体检范围（白名单 8 文件）

SupportYinModalUI / TigerReflectionMoment / CompanionModePicker / MembershipUnlockUI / TipJarUI / FiveMomentsCompassUI / FocusCircleWitnessLeaveUI / ContemplativeInquiryUI（均在 `src/ui/`）。

## 修复

| 文件 | 级别 | 问题与修复 |
|---|---|---|
| `SupportYinModalUI.js` | P1 | `_syncPaidCardVisibility` 在 try/catch 外读默认 `localStorage`，站点数据被禁用时抛 `SecurityError`。改为 `safeDefaultLocalStorage()`。 |
| `MembershipUnlockUI.js` | P1 | 构造函数默认 `globalThis.localStorage` 未防护，同上。 |
| `TipJarUI.js` | P1 | 构造函数默认 `globalThis.localStorage` 未防护，同上。 |
| `FiveMomentsCompassUI.js` | P1 | 构造函数默认 `localStorage` 未防护，同上。 |
| `TigerReflectionMoment.js` | P1 | `_mountBrandTaglineIfNeeded` 默认 `localStorage` 未防护；且 `mountReflectionHealthShortcut` / `syncReflectionHealthShortcut` 在 storage 为 null 时会回退去读 `localStorage`。改为安全读取；被阻止时向健康捷径传入只读空 stub，避免下游再次读取。 |
| `ContemplativeInquiryUI.js` | P1 | 构造函数默认 `localStorage` 未防护；`this._storage` 为 null 时 `contemplativeInquiryMemory` 会用 `??` 回读 `localStorage`。被阻止或无存储时改存 stub。 |
| `FocusCircleWitnessLeaveUI.js` | P1 | 同上存储问题；另：离开短语选择器点「取消」后 280ms 淡出期间若打开回应选择器（`openRespondPicker`），旧的淡出定时器会把新回应选择器 DOM 移除并释放回应槽，但 `_respondOpen` 仍为 true（浏览器复现：picker=none / respondOpen=true / slotHeld=false）。新增 `_pickerGen`，`_removePickerDom` 时递增，淡出结束时若代次或根节点已变则不再移除。 |

`CompanionModePicker.js`：存储读写已有 try/catch，pointerdown 监听为实例常驻并在 `dispose()` 解绑，未发现明确 P0/P1，未改。

说明：当前 `main.js` 启动路径仍会在更早处直接读取 `localStorage`（白名单外），所以站点数据被完全禁用时应用在构造这些组件前已初始化失败；本刀修复保证组件自身在受限存储下可独立安全运行。

## P2 备注（未改）

- `TipJarUI._onBuy` 在 `navigate` 模式保持 `_busy`，依赖页面跳转；bfcache 返回时按钮可能仍禁用。
- `FocusCircleWitnessLeaveUI` 连点「Leave」会重复 releaseLeaveSlot / requestRespondSlot（最终只剩一个选择器）。
- `TigerReflectionMoment._onReflectionCompanionInvite` 中 `companion.getStatus()` 未捕获 reject（仅实验室开关下可达）。
- `ContemplativeInquiryUI._onSitMusicToggle` 未捕获 `onToggleSitMusic` reject。

## 测试与门禁

- 新增 `src/ui/modalsMomentsUiLifecycleRuntimeBoundaries.test.js`（10 条）。
- 相关单测 22 个文件：基线 97/97 → 修后 110/110（含新增 10 条与 FocusCircleWitnessChrome 3 条）。
- 浏览器探针（Vite + Playwright，屏蔽 `localStorage` 使其 getter 抛 SecurityError）：8 个组件构造/打开均不抛错。
- `audit:entry-signal-lint` OK、`docs:check` OK（generation-gate drift=0）、`npm run build` 通过。
