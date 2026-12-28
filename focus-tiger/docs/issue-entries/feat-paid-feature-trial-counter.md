---
ledger: K2 通用按功能 3 次免费试用计数器（极简 5 步静坐 + My Personal Rituals）
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/paid-feature-trial-counter · K2 通用按功能 3 次免费试用计数器

状态：**跟进中**（代码已完成，未标已验，待 Armstrong 确认）。分支 `feat/paid-feature-trial-counter`，基线 `origin/develop` @ `26e2f7c8d`。未 push、未开 PR。不改 `ISSUE_LEDGER.md` 已有行。

## 新增 / 修改文件

| 文件 | 处理 |
|---|---|
| `focus-tiger/src/core/paidFeatureTrialCounter.js` | 新增。按 `featureId` 独立计数，默认每个付费功能 3 次免费完整体验（`DEFAULT_PAID_FEATURE_FREE_TRIALS = 3`）。导出 `getPaidFeatureTrialState` / `canUsePaidFeatureTrial` / `consumePaidFeatureTrial` / `resetPaidFeatureTrial`，可选 `opts.limit` 与 `opts.storage`。 |
| `focus-tiger/src/core/paidFeatureTrialCounter.test.js` | 新增定向单测。 |
| `focus-tiger/src/locales/slices/paid-feature-trial-counter.json` | 新增三语切片：剩余免费体验提示、用完后的温和解锁邀请（标题 / 正文 / CTA）。 |
| `focus-tiger/src/core/localStateKeys.js` | 登记并导出 `PAID_FEATURE_TRIAL_COUNTS_V1 = 'samatia.paid-feature-trials.v1'`。 |
| `focus-tiger/src/core/localStateKeys.test.js` | 断言该键已登记，且不在 `focus-tiger.*.v1` 重置白名单内、DEV 一键重置不会清掉它。 |
| `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js` | 新增 `LOCAL_BACKUP_OUTSIDE_RESET_DEVICE_TRIAL_KEYS`，声明该键与 `samatia.free-local-ai-trials.v1` 同类：不在重置白名单、不进练习备份导出。 |
| `focus-tiger/docs/issue-entries/feat-paid-feature-trial-counter.md` | 本记录。 |

## 存储键分类说明

参考实现 `freeLocalAiTrialCounter.js` 的键 `samatia.free-local-ai-trials.v1` 刻意不用 `focus-tiger.*.v1` 模式，因此不在 `FOCUS_TIGER_LOCAL_STORAGE_KEYS` 重置白名单里，也不在备份注册表的 export / exclude 行里（`feat-free-first-3-local-ai-trials.md` 亦如此记录）。

`localStateKeys.test.js` 断言白名单每一项都匹配 `/^focus-tiger\.[a-z0-9.-]+\.v1$/`，所以把 `samatia.paid-feature-trials.v1` 放进白名单会直接让该测试失败；改键名为 `focus-tiger.*` 又会偏离参考实现的命名。按任务要求「matching freeLocalAiTrialCounter's exact export/reset classification」，本刀沿用 `samatia.*` 键名，在 `localStateKeys.js` 导出常量登记，在备份注册表以独立的「白名单之外的本机试用键」清单登记，不加入重置白名单、不加入导出。`npm run audit:local-backup-coverage` 通过。

## 行为

- 存储形状：一个键，值为 `{ "<featureId>": <used> }`。
- `getPaidFeatureTrialState(featureId, opts)` 返回 `{ featureId, used, limit, remaining, exhausted }`。
- `canUsePaidFeatureTrial` 为 `remaining > 0`。
- `consumePaidFeatureTrial` 在还有剩余时加 1 并写入；已用完时不加、返回 `consumed: false`；写入失败时也返回 `consumed: false` 且状态不变。
- `resetPaidFeatureTrial(featureId)` 只清一个功能；省略或传 `null` 时清掉全部并移除该键；清掉最后一个功能时也移除该键。
- `featureId` 会去掉首尾空白；空串、非字符串视为无效：状态按已用完返回（`remaining: 0`），`canUse` 为 false，consume / 单功能 reset 不写入。
- 损坏 JSON、非对象 JSON、负数 / NaN / 字符串计数按 0 处理，小数向下取整，超过上限按上限截断；`localStorage` 抛错、缺失或 SSR 环境全部安全回落，不抛错。
- 本模块不判断付费权益，不改 `entitlementGate.js`。

## 未接线 / 后续

- 尚未接入任何 UI 或 My Personal Rituals 流程；剩余次数提示与解锁邀请文案待后续刀接线。
- 未改冻结的 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。

## 验证

- Node v24.24.0 与 v20.20.2：`paidFeatureTrialCounter`、`freeLocalAiTrialCounter`、`localStateKeys`、`audit-local-backup-coverage`、`backupRegistryImprintBeside`、`enUiNonReligiousCopyGuard`、`jaCopyGuards`、`jaLocaleSlicesParityGuard`、`mergeLocaleSlices` 共 79/79 通过。
