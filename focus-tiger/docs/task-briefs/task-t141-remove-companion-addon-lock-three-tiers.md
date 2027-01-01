# T141 · 清理退役 Companion Add-on 残留并锁定三档订阅 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t141-remove-companion-addon-lock-three-tiers.md`
> **关联 Epic**：`待核对（商业化与定价线）`

---

## 1. 目标

彻底移除已退役的 Companion Add-on 附加包定价与判断残留，全仓锁定月付/年付/终身版三档会员口径。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `224b7e657`（2026-12-29）：feat(t141): remove retired companion add-on pricing residue and lock three tiers (#2858)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t141-remove-2999-addon-residue-align-tiers.md`
- `focus-tiger/src/core/companionAddonCheckout.js`
- `focus-tiger/src/core/entitlement/companionAddonSku.js`
- `focus-tiger/src/core/entitlement/companionAddonSku.test.js`
- `focus-tiger/src/core/entitlement/t141PricingTierAlignmentGuard.test.js`
- `focus-tiger/src/core/supportPaidCardPresentation.js`
- `focus-tiger/src/core/supportPaidCardPresentation.test.js`
- `focus-tiger/src/core/supportVoiceInputMeterAndWorkEndEdgeGuard.test.js`
- `focus-tiger/src/ui/MembershipUnlockUI.js`
- `focus-tiger/src/ui/SupportYinModalUI.js`
- `focus-tiger/src/ui/SupportYinModalUI.test.js`
- `focus-tiger/src/ui/membershipCompanionUpsellRetired.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
