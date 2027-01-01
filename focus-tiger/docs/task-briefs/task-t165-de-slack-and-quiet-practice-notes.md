# T165 · 全仓去 Slack 化收口与站内极简异步共修手记板（Quiet Practice Notes） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-31` – `2026-12-31`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t165-de-slack-and-quiet-practice-notes.md`
> **关联 Epic**：`Relates to #629（Social & Circle）`

---

## 1. 目标

彻底移除面向用户的 Slack 邀请接线并收口到 The Quiet Circle + 自建 Cloudflare 邮件通讯，同时在共修圈内基于 Worker + KV 新增无评论无点赞无排名的异步共修手记板。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `2677e24f1`（2026-12-31）：feat(t165-k2): add Quiet Practice Notes async board in The Quiet Circle (#2976)
- `eace2ba12`（2026-12-31）：Remove user-facing Slack community invite wiring (T165-K1). (#2975)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/src/focusCirclePracticeNotesKv.test.ts`
- `focus-tiger/cloud/src/focusCirclePracticeNotesKv.ts`
- `focus-tiger/cloud/src/routes/focusCircle.ts`
- `focus-tiger/docs/FROM_APP_TO_CULTURE.md`
- `focus-tiger/docs/NEWSLETTER_CAPTURE.md`
- `focus-tiger/docs/SLACK_COMMUNITY_GUIDELINES.md`
- `focus-tiger/docs/issue-entries/feat-t165-k1-remove-slack-community-wiring.md`
- `focus-tiger/docs/issue-entries/feat-t165-k2-quiet-practice-notes-board.md`
- `focus-tiger/docs/product-knowledge-base.md`
- `focus-tiger/src/core/communityLink.js`
- `focus-tiger/src/core/communityLink.test.js`
- `focus-tiger/src/locales/slices/t165-quiet-practice-notes.json`
- `focus-tiger/src/styles/t165-quiet-practice-notes.css`
- `focus-tiger/src/styles/washi-wood-theme.css`
- `focus-tiger/src/ui/FocusCirclePanelUI.js`
- `focus-tiger/src/ui/FocusCirclePracticeNotesUI.js`
- `focus-tiger/src/ui/FocusCirclePracticeNotesUI.test.js`
- `marketing-site/README.md`
- `marketing-site/index.html`
- `marketing-site/ja.html`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
