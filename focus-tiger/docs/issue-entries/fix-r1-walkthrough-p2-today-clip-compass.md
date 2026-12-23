---
ledger: R1 User Story 走查 3 项 P2 修复（TODAY 分钟口径倒退 / 左栏 WHERE YOU ARE 底部裁切 / Skip Why Samatia 吃掉 Compass 首卡）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# R1 走查 3 项 P2 修复：TODAY 分钟数口径、左栏 WHERE YOU ARE 底部防裁切与 Skip Why Samatia 后重调度 Compass 首卡

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `c8c4661f2`，分支 `fix/r1-walkthrough-p2-today-clip-compass`，与 `/workspace/next-batch-bundles/` 现有 49 个 bundle 改动文件交集为 0。

## 根因与修复摘要

1. **`R1-S2` `TODAY` 分钟数口径割裂与倒退**
   - **根因 A**：`homeLayoutV2LeftLive.js` 的 `homeV2TodayMinutesDisplayValue` 对任意小于 1 分钟的在途时长（`total < 1`）强行返回 `1`，导致全新会话刚 Focusing 3 秒（`0.05 min`）`TODAY` 就显示 `1 min`，与下方 `WHERE YOU ARE` 的 `0 minutes altogether` 割裂。
   - **根因 B**：`resolveHomeV2HeldLiveMinutes` 只维护单个 `heldLive` 标量，且 `today !== lastToday` 时直接清零。用户先 Sit 10m 到 5m 中途 Rise（`DailyCompletionStore` 保持 0，`heldLive = 5`），紧接着完成 1m Breath（`todayMinutes` 从 0 变 1）时，`heldLive` 被整段清零，`TODAY` 从 `5 min` 倒退成 `1 min`。
   - **修复**：`homeV2TodayMinutesDisplayValue` 改为 `Math.floor(total)`（仅计完整分钟）；新增结构化状态转移 `resolveHomeV2HeldLiveState` 区分已结束未记账的 `bankedLive`、刚结束的 `recentEndedLive` 与当前会话 `activeLive`，并在 `homeLayoutV2Phase2.js` 接入——后续完成 1m Breath 只核销当前会话，保留先前 5m Sit 累计至 `6 min`；完整 10m Sit 达标与 Honesty 补登不重复计账；跨日归零。

2. **`R1-S2` & `R1-S4(JA)` 宽屏 `1280×800` 左栏 `WHERE YOU ARE` 卡片底部文字拦腰裁切**
   - **根因**：宽屏左栏 `CALM` / `TODAY` 卡片各占 `14px` 上下内边距，且 `WHERE YOU ARE` 内 `.growth-journey-detail__goals` 上间距与标题下间距偏松，导致 `1280×800` 下英文首场完成后 `What you want to practice` 首行、日文首页「練習したいこと」下「まだ目標はありません。」刚好卡在滚动视口下沿只露 2–3px。
   - **修复**：在 `homeLayoutV2DesignFreezeSkeleton.js` 的 `.ft-home-v2-desktop` 作用域内微调左栏 `CALM` / `TODAY` 卡片上下内边距（`14px → 10px`）及 `WHERE` 内 `.growth-journey-detail__goals` / `.growth-journey-detail__goals-title` 间距（累计回收 26px），让首行完整落于视口内无裁切，同时保留苹果风毛玻璃样式与滚动底部留白。

3. **`R1-S3` Skip Why Samatia deck 吃掉 Compass 首卡**
   - **根因**：`main.js` 冷启动 `scheduleFirstCardOffers()` 命中 `maybeOfferColdStartGoalCard()` 打开 Why Samatia deck 后即早退；`whySamatiaDeckBootstrap.js` 未在 `onClose` 中重调 `scheduleFirstCardOffers`，导致关闭 / Skip deck 后 Compass 首卡被永久跳过。
   - **修复**：`main.js` 向 `bootstrapWhySamatiaDeckUI` 传入 `scheduleFirstCardOffers`（零净增行，满足 B1 门禁基线），`whySamatiaDeckBootstrap.js` 在 `onClose` 中安全重调度；配合 `WhySamatiaDeckUI.close()` 的 `if (!this._open) return;` 与 `scheduleFirstCardOffers` 的计时器防抖 + 已见状态守卫，保证幂等、不重复弹窗、销毁不误触。

## 验证记录

- 定向单测：`homeLayoutV2LeftLive.test.js`、`homeLayoutV2Phase2.test.js`、`homeV2WhereCardBottomClip.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`tabletHomeLayout768Clearance.test.js`、`whySamatiaDeckBootstrap.test.js` 全部通过。
- `npm run check:bundle-prepush`：8/8 通过。
- 不标已验，不替 Armstrong 拍板。
