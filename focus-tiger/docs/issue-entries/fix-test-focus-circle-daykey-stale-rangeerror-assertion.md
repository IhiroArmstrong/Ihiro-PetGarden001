---
ledger: 修正 isoWeekAndFocusCircleMembershipEdgeGuard 中过期的 toLocalDayKey 抛 RangeError 断言
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/test-focus-circle-daykey-stale-rangeerror-assertion

- 日期：2026-12-22（Asia/Shanghai）
- 基线：origin/develop `3e2c32df2`
- 分支：`fix/test-focus-circle-daykey-stale-rangeerror-assertion`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

不改 ISSUE_LEDGER.md 已有行。

## 现象

`src/core/isoWeekAndFocusCircleMembershipEdgeGuard.test.js` 中「non-finite / out-of-range ms: documented existing behavior (throws RangeError)」用例失败：`Missing expected exception (RangeError): NaN`。导致 #2502、#2508、#2513、#2541 等更新过分支的 PR 的 `test:pr-smoke` 挂 1 个测试。

## 根因

#2523（`07150fb4b`）已把 `toLocalDayKey` 改为对非有限 / 无法解析 / 超出范围的 ms 不再抛 RangeError，而是回退到当前日（见 `focusCircleDayKey.test.js` 与 `dayKeyHomeLinePracticeDeepLinkEdgeGuard.test.js`）。随后合入的 #2533（`ba96b8661`）新增的这条用例仍按旧行为断言抛错。属于测试过期，不是产品 bug。

## 改动

- 只改测试：该用例改为断言 NaN、Infinity、-Infinity、8.64e15+1、'abc' 均不抛错，返回合法 `YYYY-MM-DD` 且等于当前 UTC 日（调用前后各取一次今天，跨午夜也稳定）；`null` 仍为 `'1970-01-01'`。断言数由 6 增至 21，未削弱测试。
- 未改 `src/core/focusCircleDayKey.js` 产品行为。
- `test-core-iso-week-and-focus-circle-membership-edge-guard.md`（#2533 的记录）保留为当时的历史观察，不回改；以本片为准说明当前契约。
