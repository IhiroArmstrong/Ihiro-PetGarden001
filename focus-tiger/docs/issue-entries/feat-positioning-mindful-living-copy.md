---
ledger: 定位句 · 问号简介卡与 Help Center 五阶段文章末尾补 EN/JA「Mindful Living & Inner Growth」定位句
kind: progress
status: 跟进中
updated: 2026-12-23
---

# feat/positioning-mindful-living-copy — 定位句两处（EN/JA）

- 基线：origin/develop ac8afe6c8219da739fc85ee576f0b9857875db26
- 依据：Armstrong 2026-12-23 17:38 确认的定位句，Grokie 派单。
- 状态：文案 + 定向单测已完成，已打 bundle；未 push、未开 PR；未标已验，不替 Armstrong 拍板。

## 加入的句子（原文照抄）

- EN: Samatia is here for Mindful Living & Inner Growth, in a secular sense: to help you gradually bring awareness, calm, and wisdom into everyday life.
- JA: Samatia は、世俗的な意味での、日常のための Mindful Living & Inner Growth を支えます。気づき、落ち着き、知恵を、少しずつ生活のなかへ運んでいくためのものです。

不加中文；不加回宗教相关句子。

## 改动

1. `src/locales/slices/co-practice-copy.json` · `HINT_APP_PURPOSE_BODY`（问号简介卡 `#onboarding-app-purpose` 正文，`OnboardingHintsUI.js` 用 `t('HINT_APP_PURPOSE_BODY')` 渲染，正文样式 `white-space: pre-line`）：en / ja 末尾以 `\n\n` 另起一段追加。
   - 生效来源：`mergeLocaleSlices.js` 的 `mergeLocalePack`（约 93–99 行）先复制 base（en/ja/zh.json），再把各 slice 的同名 key `Object.assign` 覆盖上去；`co-practice-copy.json` 已登记在 `localeSliceModules.js`。合并后字典中的值与 slice 一致，base 的 en.json / ja.json 旧文案不会显示。
   - 远程文案覆盖层 `uiCopySliceOverlayState.js` 只允许 Why Samatia、首页问候、久别问候、Confide 固定回复四个 slice 的 key，不含本 key。
   - 因此只改 slice；base en.json / ja.json 未改（它们不被界面读取，且属于 locale 热点文件）。
2. `src/locales/slices/help-center.json` · `HELP_CENTER_ARTICLE_KB_EDU_0005_BODY`（Help Center 五阶段文章）：en / ja 末尾以 `\n\n` 另起一段追加。该 key 只存在于 help-center.json，没有其他 slice 覆盖。

zh 两处均未改；原有正文未删改。

## 验证

- 定向 locale 相关 node --test：12 个文件 125 条全部通过。
- `npm run test:smoke`：全绿（src 单测 9087/9087，其余 smoke 子项与门禁均通过，docs:check OK）。首次在 sparse worktree 下跑时有 14 条素材存在性断言失败，原因是 sparse 排除了 `public/{sprites,ui}`；临时软链主仓素材后重跑全绿，随后已删除软链并用 `git sparse-checkout reapply` 恢复 skip-worktree。
- `npm run docs:check`：OK。
- `npm run check:bundle-prepush -- --base ac8afe6c8`：8/8 PASS。
- 零冲突：`/workspace/next-batch-bundles/` 当时为空，无其他 bundle 占用本刀文件。
