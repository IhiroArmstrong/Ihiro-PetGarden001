---
ledger: Calm Action / Honesty 桥接 / 引导提示存储边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# Calm Action / Honesty 桥接 / 引导提示存储边界审计补测

不改 ISSUE_LEDGER.md 与 TEST_TRACKER.md 已有行。本支基于 origin/develop 1d46bdf3f。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| src/core/CalmActionArriveStore.js | 稳健。它是纯内存的到达语录选择器，不读写 localStorage，因此没有损坏 JSON / 配额场景。未 arm、disarm 后、markShown 后返回 null；同日重复 arm / resolve 保持同一 id；本地跨日（含单位数月日补零）重新锁定；未知或非字符串 locale 回退 en 文案，不抛错。 |
| src/core/CalmActionRecoverStore.js | 稳健。纯内存，按 Focus 会话锁定一条语录；重复 resetSession 推进会话序号且始终返回有效语录；未知或非字符串 locale 回退 en。 |
| src/core/CalmActionReflectStore.js | 稳健。纯内存，按本地自然日锁定；跨本地午夜 / 跨年（2026-12-31 → 2027-01-01）重新锁定；未知或非字符串 locale 回退 en。 |
| src/core/CalmActionTransitionStore.js | 稳健。纯内存，每次触发重选并排除上一条；连续 40 次 en/ja 交替触发从未连续重复；未知或非字符串 locale 不抛错。 |
| src/core/HonestyBridgeStore.js | 稳健。损坏或非对象 JSON、字段类型错误、原型键载荷都回退内存态；畸形或原型样式 dateKey 视为另一天并重置为今日未展示；getItem / setItem 抛错（含配额）不外抛，运行期状态保留；storage 为 null 可用；now() 返回 Invalid Date 时 getLocalDateKey 回退真实时钟；默认 localStorage getter 抛 SecurityError 时不外抛。 |
| src/core/OnboardingHintsStore.js | 稳健。normalize 对 null / 原始值 / 数组返回 {}；畸形 ack 值被丢弃；touchFirstToast:__proto__ / constructor / toString 作为自有键保存，不污染原型；原型样式 hintId 被 mark 拒绝且读为未见；默认读写的损坏 JSON、配额失败、localStorage getter 抛错都被吞掉并保留运行期缓存；peeked → resting → done 不降级；clear 同时清提示与触屏短提示。 |

未发现真实 P2，未改任何生产代码。

## 观察项（未改代码）

- 四个 CalmAction*Store 名称带 Store，但只保存在内存中，刷新后重新选择；这与文件头注释（按天 / 按会话锁定）一致，不是持久化缺陷。
- OnboardingHintsStore.createHintsSeenStore 若调用方注入的 read() 自身抛错，构造会外抛。生产调用方都走默认 read（内部已 try/catch），触发不到。
- HonestyBridgeStore 若注入的 now() 自身抛错会外抛；生产使用默认 () => new Date()，触发不到。

## 新增测试

- src/core/calmHonestyOnboardingStoresEdgeGuard.test.js：34 条离线边界护栏，覆盖上表 6 个模块。

## 验证记录

- Node 24 与 Node 20 定向单测（新增 + 相关既有测试）：111/111 通过，0 skipped。
