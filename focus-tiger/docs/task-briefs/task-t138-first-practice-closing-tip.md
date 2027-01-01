# T138 · 首次练习结束轻提示与会话去重（First-Practice Closing Tip） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-29`，共 3 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t138-first-practice-closing-tip.md`
> **关联 Epic**：`待核对（新手首次体验线）`

---

## 1. 目标

在首次完成三呼吸/静坐后展示克制温和的结束轻提示，并确保刷新会话后不重复打扰。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `a65f34e93`（2026-12-29）：fix(t138): keep first-practice tip hidden after session refresh (#2918)
- `19cf76ab6`（2026-12-28）：feat(sit): calm first-practice closing tip for Three Breaths hotkey and optional .ics export (T138-K1) (#2853)
- `f4e6207d6`（2026-12-28）：feat(T138-K2): default-off launch at login and subtle tray weekend review dot (#2847)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/loginItem/loginItemController.js`
- `focus-tiger/desktop/loginItem/loginItemController.test.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/desktop/trayWeekendReview/trayWeekendReviewDot.js`
- `focus-tiger/desktop/trayWeekendReview/trayWeekendReviewDot.test.js`
- `focus-tiger/docs/issue-entries/feat-t138-k1-first-practice-hotkey-and-ics-tip.md`
- `focus-tiger/docs/issue-entries/feat-t138-k2-electron-login-item-and-tray-weekend-dot.md`
- `focus-tiger/docs/issue-entries/fix-t138-k1-first-practice-tip-refresh.md`
- `focus-tiger/src/locales/slices/t138-k1-first-practice-hotkey-ics-tip.json`
- `focus-tiger/src/locales/slices/t138-k2-login-item-tray-dot.json`
- `focus-tiger/src/ui/GlobalSitHotkeyPreferenceUI.js`
- `focus-tiger/src/ui/LoginItemPreferenceUI.js`
- `focus-tiger/src/ui/LoginItemPreferenceUI.test.js`
- `focus-tiger/src/ui/SimpleSitUI.js`
- `focus-tiger/src/ui/SimpleSitUI.test.js`
- `focus-tiger/src/ui/firstPracticeGentleTriggerTip.js`
- `focus-tiger/src/ui/firstPracticeGentleTriggerTip.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
