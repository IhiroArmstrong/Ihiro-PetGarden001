---
ledger: 付费权益宽限期与个人记忆存储完整性加固（entitlement 与 yinPersonalMemory 体检修复）
kind: progress
status: 跟进中
updated: 2026-12-18
---

本支仅在 `focus-tiger/src/core/entitlement/` 与 `focus-tiger/src/core/yinPersonalMemory/` 内修复 6 项 P1 完整性缺陷并补齐 9 条 TDD 回归单测，不改 `ISSUE_LEDGER.md` 已有行：

1. `entitlementGate.js`：`resolveSubscriptionEntitled` 在已知 `periodEndsAt` 已超过 7 天过期宽限后直接返回未授权，不再落入 `lastVerifiedAt` 离线宽限将宽限期拉长至最长 14 天，并拦截非有限 `now`（如 `-Infinity`）。
2. `entitlementState.js` / `entitlementOwnership.js` / `entitlementGate.js` / `cloudEntitlementProvider.js` / `mockEntitlementProvider.js`：严格要求布尔 `=== true` 防止损坏字符串 `"false"` / `"0"` 误解锁；清洗 `ownership.meta` 原型污染键并拒绝数组；封装 `safeDefaultStorage()` 兜底受限环境下 `globalThis.localStorage` getter 抛出的 `SecurityError`。
3. `yinPersonalMemorySuppress.js`：`findActiveMemoriesForConfideTurn` 改为按 `;` 精确匹配 turn 标签，修复抑制 turn 1 时误删 turn 10–19 记忆的子串碰撞。
4. `yinPersonalMemoryRemember.js`：`applyYinMemoryRemember` 改为按 `;` 精确匹配 `rule:<ruleId>`，修复 `pattern-monday` 覆写 `pattern-monday-crowded` 的前缀碰撞；`rememberFromConfideTurn` 在同毫秒重复观察更新 `confidence` / `evidence` 时正确返回 `remembered: true`。
5. `yinPersonalMemoryForget.js`：`yinMemoryWhyCopyKey` 按 `;` 识别真实 `rule:<id>;confide:turn:<n>` 证据串，恢复 `YIN_MEMORY_WHY_CONFIDE` 来源文案与日期展示。
6. `yinPersonalMemorySchema.js`：`normalizeYinMemoryEntry` 校验 `sourceRoute` 白名单（`confide_fallback` / `system_session_fact`），防止 `safety_redirect` 行经反序列化进入状态或 L3 注入。

验证：`src/core/entitlement/*.test.js` 与 `src/core/yinPersonalMemory/*.test.js` 共 72/72 通过，相邻权益单测 21/21 通过，待合入后统一验收。
