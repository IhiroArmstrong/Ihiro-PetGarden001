---
ledger: T150-K1a Apple Focus 核心状态机与情境建议底座
kind: progress
status: 待合入
updated: 2026-12-29
---

# T150-K1a Apple Focus companion core（2026-12-29，Asia/Shanghai）

分支 `feat/t150-k1a-apple-focus-companion-core`，基线 `origin/develop` @ `dbaa3861d0b80110fb3033fae556b3297ebf1288`。纯新增，不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。不 push、不开 PR。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/focusCompanion/focusCompanionModes.js` | 4 模式白名单 `work / personal / dnd / off` 与 `normalizeFocusCompanionMode` |
| `focus-tiger/src/core/focusCompanion/focusCompanionSuggestions.js` | 情境建议映射与抑制标记 |
| `focus-tiger/src/core/focusCompanion/focusCompanionState.js` | 状态机、可注入存储适配器、默认内存适配器 |
| `focus-tiger/src/core/focusCompanion/index.js` | 给 T150-K1b 的统一出口 |
| `focus-tiger/src/core/focusCompanion/focusCompanion.test.js` | 契约与隐私边界单测 |
| `focus-tiger/src/locales/slices/apple-focus-companion.json` | EN / JA / ZH 文案（`FOCUS_COMPANION_*`） |
| `focus-tiger/docs/issue-entries/feat-t150-k1a-apple-focus-companion-core.md` | 本记录 |

不碰 `localStateKeys*`、`localBackupStorageRegistry.js`、`desktop/*`、`practiceDeepLink*`、`marketing-site/*`、冻结主 JSON、`localeSliceModules.js`。代码中没有任何 `focus-tiger.*.v1` 存储键字面量。

## 行为

- 只接收用户主动配置的模式。大小写与首尾空白容错；非法值返回 `ok: false`、`mode: null` 并给出 `reason`（`empty` / `invalid_type` / `unknown_mode`），不悄悄改成某个模式。
- 隐私：不读取、不采集、不推导窗口标题、键盘输入、活跃应用、屏幕内容或加班时长。单测扫描核心源码（去掉注释后）锁死相关 API 名，并确认不引用 `ui`、不使用 `localStorage`。
- 建议映射：
  - `work`：`ground_2m`（Ground 2 min）、`three_breaths`（Three Breaths）、`after_the_meeting`（After the Meeting）。
  - `personal`：`personal_rituals`、`sit_with_yin`（5 步静坐 Sit with Yin）。
  - `dnd`：空列表，`suppressReminders: true`、`suppressWeekendTrayDot: true`。
  - `off`：空列表，两个抑制标记均为 `false`。
  - 每条建议带 `id`、`labelKey`、`label`、`action`、`minutes`、`deepLink`（未知入口为 `null`）。
- `work → off`：仅在总开关开启且从 `work` 切到 `off` 时生成一条待展示提示，文案 `Work can wait. Take a moment for yourself.`。已是 `off` 时重复调用、`personal → off`、`dnd → off` 都不触发。
- `dismissWorkToOffPrompt(promptId?)` 一键关闭；同一轮不再弹出。下一次真正的新一轮 `work → off` 才会再出现。距上次提示不足 10 分钟的高频 `work → off` 不再提示（`suppressedByCooldown: true`），冷却时长可用 `cooldownMs` 注入。
- `setEnabled(false)` 清除待展示提示；关闭期间建议为空、抑制标记为 `false`（不覆盖），也不生成提示。

## T150-K1b 对接契约

- 适配器：`{ read(): State | null, write(state): void, clear?(): void }`。默认 `createMemoryFocusCompanionAdapter()`。K1b 登记 localStorage 键后传入持久化适配器即可。损坏数据逐字段回落默认值。
- `createFocusCompanionStore({ adapter?, now?, cooldownMs? })` 返回：
  - `getState()` → `{ version, enabled, mode, previousMode, updatedAt, workToOffPrompt, workToOffHistory }`
  - `setMode(nextMode, { now? })` → `{ ok, changed, reason, promptRaised, state }`
  - `setEnabled(bool)`、`dismissWorkToOffPrompt(promptId?)`、`getWorkToOffPrompt()`
  - `getSuggestions()`、`getSuppressionFlags()`
  - `subscribe(listener)` → 取消订阅函数；`reset()`
- `workToOffPrompt`：`{ pending, promptId, message, messageKey, dismissed, raisedAt, suppressedByCooldown }`。
- 深链 `samatia://focus?mode=...` 的解析与 Popover / 设置页接线留给 K1b。

## 验证

- Node 24 与 Node 20 定向单测：`focusCompanion.test.js`、`enUiNonReligiousCopyGuard`、`jaCopyGuards`、`localStateKeyLiteralScan.test.js` 全绿。
- `check-locale-slices`、`check:test-weakening`、`audit:b1-architecture-gate`、`docs:check`、`check:bundle-prepush`、`bundle:pack`、`test:smoke`、隔离 `bundle:verify` 见交付回报。
