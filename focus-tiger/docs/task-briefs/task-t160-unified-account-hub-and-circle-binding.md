# T160 · 轻量统一账号中心（Unified Account Hub）与小圈子邮箱绑定 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-30` – `2026-12-30`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t160-unified-account-hub-and-circle-binding.md`
> **关联 Epic**：`Relates to #634 / #629（账号与共修圈）`

---

## 1. 目标

复用现有邮箱 OTP 与零明文 HMAC KV 索引，将顶栏 `Sign in` 收口为唯一统一 Account 面板，整合权益、T159 备份与 Focus Circle 成员身份换机绑定；私人倾诉严守本机。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `0ea39284c`（2026-12-30）：feat(account-hub): unify Account Hub UI with T159 backup and T160-K1 Focus Circle binding (T160-K2) (#2957)
- `3fe2b7061`（2026-12-30）：feat(cloud): T160-K1 account email to Focus Circle binding and restore (#2959)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/src/index.ts`
- `focus-tiger/cloud/src/lib/accountFocusCircleBindingKv.ts`
- `focus-tiger/cloud/src/routes/accountFocusCircleBinding.test.ts`
- `focus-tiger/cloud/src/routes/accountFocusCircleBinding.ts`
- `focus-tiger/docs/issue-entries/feat-t160-k1-account-focus-circle-binding.md`
- `focus-tiger/docs/issue-entries/feat-t160-k2-unified-account-hub-ui.md`
- `focus-tiger/src/core/focusCircle/accountFocusCircleApi.js`
- `focus-tiger/src/core/focusCircle/accountFocusCircleApi.test.js`
- `focus-tiger/src/core/focusCircleMembership.js`
- `focus-tiger/src/locales/slices/t160-k2-unified-account-hub.json`
- `focus-tiger/src/ui/AccountFocusCircleBindingCardUI.js`
- `focus-tiger/src/ui/AccountFocusCircleBindingCardUI.test.js`
- `focus-tiger/src/ui/EmailJourneyRestorePanelUI.js`
- `focus-tiger/src/ui/accountHubSections.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
