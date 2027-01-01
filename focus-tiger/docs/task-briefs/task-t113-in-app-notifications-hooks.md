# T113 · 站内通知产品发布与事件钩子（Product Release & Event Hooks） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-08` – `2026-12-08`，共 8 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t113-in-app-notifications-hooks.md`
> **关联 Epic**：`待核对（通知线）`

---

## 1. 目标

打通产品版本发布与关键练习/里程碑事件的站内通知触发钩子，按既定频控向用户安静投递站内消息。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `75be734cb`（2026-12-08）：Merge pull request #2014 from IhiroArmstrong/feature/t113-product-release-hook
- `c936099a4`（2026-12-08）：Merge pull request #2013 from IhiroArmstrong/feature/t113-remaining-event-hooks
- `6ae0a0c2b`（2026-12-08）：feat(T113): enqueue product-release when the update chip shows
- `88dc17b97`（2026-12-08）：feat(T113): wire remaining default-on inbox events
- `80acd534d`（2026-12-08）：Merge pull request #2010 from IhiroArmstrong/feature/t113-in-app-notifications
- `938b37c0e`（2026-12-08）：fix(T113): visibility e2e and lotus notification hook recursion
- `b8d685b07`（2026-12-08）：fix(T113): CI gates for PR #2010 without baseline bumps
- `8c1d17c86`（2026-12-08）：feat(T113): in-app notification center and H-94 entry

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feature-t113-product-release-hook.md`
- `focus-tiger/docs/issue-entries/feature-t113-remaining-event-hooks.md`
- `focus-tiger/docs/task-entries/t113-in-app-notifications.md`
- `focus-tiger/docs/tracker-entries/feature-t113-product-release-hook.md`
- `focus-tiger/docs/tracker-entries/feature-t113-remaining-event-hooks.md`
- `focus-tiger/e2e/helpers/product-shell.js`
- `focus-tiger/e2e/micro-ritual.spec.js`
- `focus-tiger/e2e/weekly-practice-heatmap.spec.js`
- `focus-tiger/src/boot/boot-honesty-companion.js`
- `focus-tiger/src/boot/boot-honesty-companion.test.js`
- `focus-tiger/src/core/HonestyCheckInController.js`
- `focus-tiger/src/core/guidedMeditationAmbientSession.js`
- `focus-tiger/src/core/inAppNotificationLiveService.js`
- `focus-tiger/src/core/inAppNotificationLiveService.test.js`
- `focus-tiger/src/core/inAppNotificationMainBridge.js`
- `focus-tiger/src/core/inAppNotificationMainBridge.test.js`
- `focus-tiger/src/core/inAppNotificationWiring.js`
- `focus-tiger/src/core/inAppNotificationWiring.test.js`
- `focus-tiger/src/core/innerMirror/innerMirrorStore.js`
- `focus-tiger/src/core/journeyPracticeMemory.js`

### 既有仓库配套记录
- `focus-tiger/docs/task-entries/t113-in-app-notifications.md`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
