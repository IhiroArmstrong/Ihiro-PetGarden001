---
ledger: 'PR #2363 · test:pr-smoke 逻辑冒烟失败（ja 文案守卫 + B1 main.js 行数基线）'
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix PR #2363 test:pr-smoke

状态：**跟进中**（未标已验）。分支基于 PR #2363 head `09a5d32ac`，已合入 `origin/develop` `02c3b026c`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md` 已有行。

## 根因
1. 新切片 `src/locales/slices/free-user-paid-feature-notice.json` 的 ja `FREE_USER_PAID_FEATURE_NOTICE_LINK` 按设计保留入口名「Support Yin」，与 en 相同且为纯拉丁字符；`src/ui/freeUserPaidFeatureNotice.test.js` 明确锁定 ja 链接文案为 `'Support Yin'`。但该 key 未登记进 `src/locales/jaCopyGuards.js` 的品牌/专名允许名单 `JA_MAY_MATCH_EN`，于是 `src/locales/i18n.test.js` 的两条 ja 守卫（不得照抄 en、须含日文字符）失败。
2. `scripts/b1-architecture-gate.test.js` 要求 `main.js` 行数与 `docs/audit/b1-architecture-gate-baseline.json` 锁定值完全相等；本 PR 把 ambient 提示抽到 `ambientLockedDeepTrackNotice.js`，`main.js` 由 7655 降到 7631，但基线未同步下调，于是 `7631 !== 7655`。

## 改动
- `src/locales/jaCopyGuards.js`：把 `FREE_USER_PAID_FEATURE_NOTICE_LINK` 加入 `JA_MAY_MATCH_EN`（与既有 `SUPPORT_PRO_TITLE` 同类的入口/品牌名）。未改任何文案，未放宽或删除任何断言。
- `docs/audit/b1-architecture-gate-baseline.json`：`mainJsLineCount` 7655 → 7631（只降不升，沿用 `0cb99bb81` 下调先例）。

## 验证
- `npm run test:smoke`（Logic smoke 全链路）exit 0：src 单测 5183/5183，其余 confide / docs:check / lint / 脚本单测（含 b1 gate 2/2）全部通过。
- CI 同款 `node scripts/check-test-weakening.mjs --base 02c3b026c`：✓ 未发现测试弱化迹象。
