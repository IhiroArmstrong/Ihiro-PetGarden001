# T128 · 个人静心空间定位升级与官网/站内 Meta 文案对齐 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 4 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：A/B 类（文案与定位）。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t128-personal-space-positioning-and-meta.md`
> **关联 Epic**：`待核对（品牌与官网线）`

---

## 1. 目标

将官网 Hero、Meta/OG/Twitter 卡片及应用内帮助入口统一聚焦于「个人静心空间（Personal Space）」品牌定位。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `b0d1fa1b8`（2026-12-28）：feat(marketing): align meta/OG/Twitter copy with T128 positioning and show three in-app pricing tiers (T137) (#2846)
- `7457918f6`（2026-12-28）：feat(copy): focus marketing hero and in-app help entry points on personal space (T128 Option A) (#2838)
- `3ca9809e7`（2026-12-28）：feat(marketing): T128 category positioning and Zero-Chat Co-Sitting copy (EN/JA) (#2775)
- `a67b2bdf4`（2026-12-28）：feat(why-samatia): sync T128 category hook and Zero-Chat Co-Sitting copy into deck and cloud freeze (#2774)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/src/lib/tasteUiCopySlicesFreeze.ts`
- `focus-tiger/docs/issue-entries/feat-t128-category-positioning-zero-chat-copy.md`
- `focus-tiger/docs/issue-entries/feat-t128-marketing-hero-and-help-copy-focus.md`
- `focus-tiger/docs/issue-entries/feat-t128-why-samatia-deck-copy-sync.md`
- `focus-tiger/docs/issue-entries/feat-t137-marketing-meta-og-and-pricing-alignment.md`
- `focus-tiger/src/locales/slices/co-practice-copy.json`
- `focus-tiger/src/locales/slices/co-practice-copy.test.js`
- `focus-tiger/src/locales/slices/help-center.json`
- `focus-tiger/src/locales/slices/why-samatia-deck.json`
- `focus-tiger/src/locales/t128HeroHelpCopyFocus.test.js`
- `focus-tiger/src/locales/whySamatiaDeckT128CopySync.test.js`
- `marketing-site/category-positioning-zero-chat.test.js`
- `marketing-site/index.html`
- `marketing-site/ja.html`
- `marketing-site/prelaunch-pricing-privacy.test.js`
- `marketing-site/slice0-contract.test.js`
- `marketing-site/t137-meta-og-pricing-alignment.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
