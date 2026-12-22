---
ledger: 核心智慧 / 备份开关 / 会话存储边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 核心智慧 / 备份开关 / 会话存储边界审计补测

不改 ISSUE_LEDGER.md 与 TEST_TRACKER.md 已有行。本支基于 origin/develop 0830bd915。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| src/core/practiceBackup/practiceBackupOptIn.js | 稳健。损坏 / 非对象 JSON 回空态；字段类型错误被归一；缺失 storage、getItem 抛错不抛出；配额失败与静默 no-op 写入在会话内仍可读到最近意图；原型链键不污染。 |
| src/core/coPracticeResearchWeekLedger.js | 稳健。负数 / Infinity 被 clamp，NaN 归 0，字符串计数丢弃；周键与 route 键的 __proto__ / constructor / prototype 被跳过，weeks 为无原型对象；跨年 ISO 周（2025-12-29 与 2026-01-01 同属 2026-W01，2027-01-03 属 2026-W53）分桶正确；计数到上限饱和；配额失败返回 false。 |
| src/core/DailyWisdomStore.js | 稳健。损坏缓存忽略；字段类型错误归一；已存 quote 不在池中时同日重选；空日期 / 空池返回 null 不写；配额失败时同日稳定、跨日在内存推进；getState 返回副本。 |
| src/core/coPracticeGiftArtStore.js | 发现并修复 3 处真实边界问题，见下。 |
| src/core/homeLayoutV2Phase2Stores.js | 稳健。它是内存注册表，不做持久化，因此没有损坏 JSON / 配额场景。注册前读取返回 null；注册前登记 where controls 为 no-op；deps 缺 store 时回退到基于 storage 的默认实例；NaN / 负数分钟归 0。 |
| src/core/FocusSessionEndStore.js | 稳健。Infinity / NaN / 负数 / 0 不写入；存储中的 1e999、字符串、负数、损坏 JSON 读为 null 且不覆盖有效内存态；配额失败保留运行期状态。recordSessionEnded(undefined) 走默认参数 now()，属正常语义。 |

## coPracticeGiftArtStore.js 修复

1. 写入失败被报成成功：writeCoPracticeGiftArtState 调用 setStorage 后固定返回 true，而 setStorage 会吞掉配额 / 禁用存储错误并返回 false。结果 recordCoPracticeGiftArtBDay 在配额失败时仍返回 true（表示新的一天已追加），persistCoPracticeGiftArtGrant 也返回 true，但数据没有落盘。修法：返回 setStorage(...) === true。修前 quota 下三者均返回 true；修后均返回 false。
2. 非有限 grantedAt 导致赠画丢失：grantedAt 为 Infinity 时写入被 JSON 序列化成 null，下次读取时 typeof grantedAt === 'number' 不成立，整条 grant 被丢弃，之后同一 id 可被再次发放。修法：persist 时非有限值回退 Date.now()；normalize 时把 grantedAt 为 null 或非有限数字的合法 grant 保留并置 grantedAt 为 0（grantedAt 没有业务读取方）。修前写入后读回 grants 为空；修后读回 1 条，重复发放返回 false。
3. 缺 grantedDayKey 的 grant 假成功：persist 返回 true，但 normalize 会过滤掉该行。修法：grantedDayKey 不是字符串时直接返回 false。

## 观察项（未改代码）

- coPracticeResearchWeekLedger.js：now() 返回 Invalid Date 时会写入 "NaN-WNaN" 周桶。生产调用方使用真实日期，不影响已有周数据。
- homeLayoutV2Phase2Stores.js / practiceAggregate.js：注入的 lotusPondStore 若返回 Infinity，Math.max(0, Infinity) 会透传 Infinity。正式 LotusPondStore 已用 Number.isFinite 归一，产品路径触发不到。

## 新增测试

- src/core/wisdomBackupOptInAndSessionStoresEdgeGuard.test.js：45 条离线边界护栏，含上述 3 处修复的回归用例。

## 验证记录

- Node 24 与 Node 20 定向单测（新增 + 6 个模块相关既有测试）：197/197 通过。
- npm run check:bundle-prepush：8/8 通过。
