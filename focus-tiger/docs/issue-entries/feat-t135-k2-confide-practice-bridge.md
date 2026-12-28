---
ledger: T135-K2 实践连接型 AI 陪伴：Confide 回复下方极克制一键微练习桥（Relates to #639）
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t135-k2-confide-practice-bridge · T135-K2 Confide 回复下方一键微练习桥

Relates to #639 · T135-K2

状态：**跟进中**（代码已完成，未标已验，待 Armstrong 确认）。分支 `feat/t135-k2-confide-practice-bridge`，基线 `origin/develop` @ `7457918f6`。未 push、未开 PR。不改 `ISSUE_LEDGER.md` 已有行。

## 新增 / 修改文件

| 文件 | 处理 |
|---|---|
| `focus-tiger/src/core/confide/confidePracticeBridge.js` | 新增独立策略模块。导出 `CONFIDE_PRACTICE_BRIDGE_IDS`（breathing / grounding / simple_sit）与 `resolveConfidePracticeBridge(...)`，最多返回 1 条建议，不打分、不列清单。 |
| `focus-tiger/src/core/confide/confidePracticeBridge.test.js` | 新增定向单测：危机安全门 / 危机元数据 / 危机文本 100% 返回 null、三语三类线索各最多 1 条、中性输入静默省略、`ConfideToYinUI.js` 极薄接线守卫。 |
| `focus-tiger/src/locales/slices/confide-practice-bridge.json` | 新增三语切片：三条微练习入口的温和可选提示与按钮文字。 |
| `focus-tiger/src/ui/ConfideToYinUI.js` | 极薄接线：回复语音控件下方插入一条可选次入口；点击后关闭 Confide 并打开对应正式微练习。 |
| `focus-tiger/docs/issue-entries/feat-t135-k2-confide-practice-bridge.md` | 本记录。 |

## 行为

- 线索映射（EN/ZH/JA）：焦虑 / 紧张 / 胸口发紧 / 喘不过气 → 三次呼吸；心乱 / 走神 / 想太多 / 静不下来 → Grounding；疲惫 / 想静一静 / 想安静坐一会 → 极简五步静坐。回复路由 `anxious` / `scattered` / `tired` 也作为线索。多类同时命中时按 呼吸 → Grounding → 静坐 取 1 条。
- 中性、事实类、空输入：返回 `null`，界面不出现任何入口。
- 安全红线：`crisisSafetyGateActive`、`isCrisis`、`l1Hold`、`semanticCrisis` 为真，`safetyLevel` 不是 none/ok/safe/normal/clear/low，路由为 `safety_redirect` / `safety_care` 或含 crisis/safety/l1，或用户输入 / 回复命中现有只读 `matchesSafetyRedirect` 或防御性危机词时，一律返回 `null`。安全匹配器抛错时按危机处理（不显示）。
- UI 层：`_crisisSafetyGateActive === true` 时 DOM 层直接不显示；每次新回复开始、等待回复、打开、关闭面板时先清掉上一条入口。
- 点击：先关闭 Confide 面板让微练习完整可见；若传入 `handlers.onOpenPracticeBridge(id)` 则交给它，否则走正式入口：
  - breathing → 已上线的 Three Breaths 快速呼吸浮层（`createThreeBreathsQuickSession().start()`，与桌面触发同一浮层）；
  - grounding → 首页右栏第 5 槽 `#ft-home-v2-skeleton-right-grounding` 的正式点击路径；
  - simple_sit → 共享五步静坐浮层 `createSimpleSitUI().open()`（该浮层此前尚未挂载到任何入口，本刀由 Confide 桥首次接入）。
- 样式：暖米毛玻璃次按钮共享 token（`SECONDARY_BTN_*`），`:lang(ja)` 加 `word-break: auto-phrase; overflow-wrap: anywhere; line-break: strict;`。
- 未改 `main.js`、`l1Hold.js`、任何危机分类器、`GENERATION_SURFACES.md`；未改冻结 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。

## 验证

- Node v24.24.0 与 v20.20.2：`src/core/confide/*.test.js`、`ConfideToYinUI*`、`confide*` UI 单测、`SimpleSitUI`、`threeBreathsQuickSession`、`enUiNonReligiousCopyGuard`、`jaCopyGuards`、`jaLocaleSlicesParityGuard`、`mergeLocaleSlices`、`zhCoreSlicesTranslatedGuard` 共 917/917 通过。
