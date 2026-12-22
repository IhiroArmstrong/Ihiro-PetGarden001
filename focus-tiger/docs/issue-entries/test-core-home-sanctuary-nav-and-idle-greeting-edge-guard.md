---
ledger: 首页圣殿导航、闲置问候与纪念预览 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-home-sanctuary-nav-and-idle-greeting-edge-guard

基线：origin/develop 7d81d0aeb。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| src/core/homeIdleGreeting.js | 未发现真实 P2。问候池冻结且 4 个键唯一；Invalid Date / null / 非法字符串 / 对象 / NaN / Infinity 经 getLocalDateKey 回退当天；同一本地日内（含闰日、年末年初）稳定；时间戳入参与 Date 一致。 |
| src/core/homeLayoutV2PracticeHooks.js | 未发现真实 P2。四个记录入口各有正确兜底 kind，pending quickstart 只消费一次；null 存储、读写抛错、localStorage getter 抛 SecurityError 均不抛；未知 kind 不写；微仪式处理器在 FOCUSING / CELEBRATE 下 no-op，缺 onboardingHints / microRitualUI 时安全，重复触发步骤顺序一致。 |
| src/core/homeMemorabiliaPreview.js | 未发现真实 P2。三处存储损坏 JSON、非数组 id 列表、未知 id、原型键（constructor / __proto__ / toString）均被底层读取过滤；getItem 抛错、原始类型 deps、显式 null storage、localStorage getter 抛错均安全；无时间戳的 archive 条目不会排在有时间戳条目之前。小观察：存储里若出现重复 id（正常写入与备份合并均去重，只可能来自外部篡改），count 会重复计数；影响仅限损坏数据，未改。 |
| src/core/homeSanctuaryNavGate.js | 未发现真实 P2。null / undefined / 缺方法存储读作未见且标记被忽略；只有精确值 1 视为已见；getItem / setItem 抛错静默降级；重复标记幂等。 |
| src/core/homeSanctuaryNavPulseChrome.js | 未发现真实 P2。孤儿脉冲连同宿主 class 被清理，挂在角落 FAB 上的脉冲保留；FAB 缺失 / hidden / aria-hidden / display:none / visibility:hidden 均返回 null；同步重复调用幂等，无 FAB 时安全。小观察：无 document 的 Node 环境下 syncSanctuaryNavPulseChrome() 会因直接访问 document 抛 ReferenceError（removeOrphanSanctuaryNavPulses 与 resolveSanctuaryNavCompassFab 已有守卫）；唯一调用方 HomeSanctuaryNavFanUI.syncPulseChrome 只在浏览器 / Electron 渲染进程运行，不影响产品，未改。 |
| src/core/homeYinGreetingColdStartHold.js | 未发现真实 P2。无 document、畸形 document、查找抛错均返回不可见；三张首卡只在 is-visible 且未 hidden / aria-hidden / visibility:hidden 时算展示；欢迎气泡关闭时从 DOM 移除，按挂载判断正确；两张冷启动卡都已见时不再挂起；读取不写存储。小观察：存储读取抛错时按未见处理而继续挂起，横幅侧有等待超时兜底；shouldHoldHomeYinGreetingForColdStart(null) 会抛错，但调用方不传 null，未改。 |

## 新增单测

- src/core/homeSanctuaryNavIdleGreetingEdgeGuard.test.js（36 例，覆盖 6 个模块；存储键全部从已注册常量导入，无未注册 focus-tiger 键字面量）

双 Node（20.20.2 / 24）定向运行新测试 + 既有相关测试 + localStateKeyLiteralScan.test.js：79/79 全绿。未标已验，待人工确认。
