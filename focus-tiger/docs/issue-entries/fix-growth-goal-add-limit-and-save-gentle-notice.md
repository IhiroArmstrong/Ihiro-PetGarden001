---
ledger: 排队表 #17 剩余部分审计 P2-1（个人成长目标「Add goal」静默失败）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/growth-goal-add-limit-and-save-gentle-notice

状态：**跟进中**（未标已验）。基线 `origin/develop` `9b1f8e4e3`。未 push、未开 PR。未改 `ISSUE_LEDGER.md`。

## 根因

`focus-tiger/src/ui/GrowthJourneyDetailUI.js` 的「Add goal」点击处理调用 `addAuthorizedGrowthGoal`，失败时直接 `if (!result.ok) return;`。
`growthStateStore.js` 在进行中目标已达 `GROWTH_AUTHORIZED_GOAL_MAX`（5）时返回 `{ ok: false, reason: 'full' }`，写入失败时返回 `{ ok: false, reason: 'persist-failed' }`。
两种情况下按钮看起来像失灵：没有提示，输入框内容保留，用户不知道原因。

## 改动

- `focus-tiger/src/ui/GrowthJourneyDetailUI.js`
  - 在目标表单的同意提示下方新增一条 `growth-state-goals-add-notice`（`role="status"`），复用现有 `growth-journey-detail__goals-consent-hint` 的温和暖棕样式，没有裸红字。
  - `reason: 'full'`：显示「进行中的目标已有 5 条，先完成或删除一条再添加」。
  - `reason: 'persist-failed'` 或其他非空失败（含抛出的异常，异常被捕获，不外露）：显示「这一条暂时没能保存，已有的目标没有改动」。
  - `reason: 'empty'` 仍保持安静（原行为，审计认为可接受）。
  - 提示在成功添加、编辑输入框、关闭后重新打开面板时清除。失败时保留输入内容。
- 新增 `focus-tiger/src/locales/slices/growth-goal-add-feedback.json`：`GROWTH_GOAL_ADD_LIMIT_NOTICE` 与 `GROWTH_GOAL_ADD_SAVE_FAILED_NOTICE` 的 EN / ZH / JA 文案。未改 `en.json` / `zh.json` / `ja.json`；`localeSliceModules.js` 为本地生成且已 gitignore，不提交。
- 新增 `focus-tiger/src/ui/growthGoalAddFeedback.test.js`：锁定上限提示、保存失败提示（无原始异常外露）、成功添加 / 编辑输入 / 重新打开后提示清除、空输入保持安静、复用温和样式。

## 说明

- 中文目前是 draft 语言（`localeRegistry.js` 中 `zh.status = 'draft'`），`setLocale('zh')` 不会切换，所以界面渲染用例在实际生效的语言下断言；中文文案通过 `tInLocale('zh', key)` 与切片逐字比对锁定。

## 本地验证

- 相关单测（`growthGoalAddFeedback`、`GrowthJourneyDetailUI.restoreCopy`、`growthGoal*`、`growthJourney*`、`growthStateV1`、`notifMembershipDataPanelsEdgeGuard`、`jaCopyGuards`、locale slice 相关）：Node 24 与 Node 20.20.2 均 121/121。
- 门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`check-locale-slices.js`、`copyright:header-check` 通过；`jaCopyGuards` 以 `node --test src/locales/jaCopyGuards.test.js` 运行通过（仓库没有 `test:jaCopyGuards` 这个 npm script）。
- 未做浏览器模拟点击；单测 ≠ 人工已验。
