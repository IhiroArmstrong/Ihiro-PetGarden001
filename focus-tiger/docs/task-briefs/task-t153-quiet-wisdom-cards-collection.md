# T153 · 静心感悟卡（Quiet Wisdom Cards）与本机珍藏 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-30`，共 4 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t153-quiet-wisdom-cards-collection.md`
> **关联 Epic**：`Relates to #640（可见成长）`

---

## 1. 目标

实现 Quiet Wisdom 静心短句卡的生成、本机持久化珍藏、成长作品集串联与桌面壁纸联动。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `eeb58c07d`（2026-12-30）：feat(t153-k2f): persist Quiet Wisdom collection on this device (#2948)
- `c752001aa`（2026-12-29）：feat(t153-k2e): wire Quiet Wisdom collection into portfolio and card modal (#2933)
- `ff162f4e8`（2026-12-29）：feat(t153-k2c): add private quiet wisdom collection store (#2905)
- `c916e8ccc`（2026-12-29）：feat(t153-k1): add Quiet Wisdom Cards renderer and confirmation modal (#2879)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t153-k1-quiet-wisdom-card-renderer.md`
- `focus-tiger/docs/issue-entries/feat-t153-k2c-quiet-wisdom-collection-store.md`
- `focus-tiger/docs/issue-entries/feat-t153-k2e-quiet-wisdom-collection-and-portfolio-wiring.md`
- `focus-tiger/docs/issue-entries/feat-t153-k2f-quiet-wisdom-collection-persistence.md`
- `focus-tiger/docs/local-backup-storage-registry.md`
- `focus-tiger/src/core/focusCoinsAward.test.js`
- `focus-tiger/src/core/focusCoinsRedeem.test.js`
- `focus-tiger/src/core/growthPortfolio/growthPortfolioAggregate.js`
- `focus-tiger/src/core/growthPortfolio/growthPortfolioClarityMoments.test.js`
- `focus-tiger/src/core/growthPortfolio/growthPortfolioReaders.js`
- `focus-tiger/src/core/growthPortfolio/index.js`
- `focus-tiger/src/core/localStateKeys.js`
- `focus-tiger/src/core/localStateKeys.test.js`
- `focus-tiger/src/core/practiceBackup/backupRegistryImprintBeside.test.js`
- `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupLocalIo.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupOverwriteAndMalformedGuard.test.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.js`
- `focus-tiger/src/core/quietFocusPersistenceBackup.test.js`
- `focus-tiger/src/core/quietWisdomCards/quietWisdomCardRenderer.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
