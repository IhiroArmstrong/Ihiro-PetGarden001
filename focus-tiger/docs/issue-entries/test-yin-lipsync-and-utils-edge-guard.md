---
ledger: Yin 口型同步 3 模块与 Storage / localDate 边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/yin-lipsync-and-utils-edge-guard

基线：`origin/develop` `205b6b402`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/character/yinLipSyncRange.js` | 未发现真实 P1/P2。nullish / 空白 / 畸形 JSON / 负数 / NaN / Infinity 均返回 null；非有限 `charCount` / `elapsedMs` 归 null；防抖对非有限 now 拒绝、时钟回拨丢弃。小观察：对象里 `location: ''` 会被 `Number('')` 当成 0（`location: null` 则正确返回 null），仅影响异常载荷的口型起点，不影响稳定性，未改。 |
| `src/character/yinLipSyncController.js` | 未发现真实 P1/P2。重复 `start()` 只订阅一次；`stop()` / 结束状态 / `dispose()` 清掉 pause、fallback arm、cadence 三类定时器并卸载覆盖层；快速 speaking/stop 循环不叠加覆盖层；静默时的 range 被忽略；缺 document / stage、无 bridge、bridge 订阅抛错均降级不抛；被抢占旧句的尾部结束事件不会误停新句；reduced-motion 下不排定时器。模块只用 `setTimeout`，不用 rAF。 |
| `src/character/yinLipSyncBootstrap.js` | 未发现真实 P1/P2。无 document 时不执行；`loading` 时用 `{ once: true }` 等 DOMContentLoaded；已就绪时直接初始化；`initYinLipSync` 单例幂等。 |
| `src/utils/Storage.js` | 未发现真实 P1/P2。损坏 / 截断 JSON 回退 fallback；`QuotaExceededError` / `SecurityError`、localStorage getter 抛错、存储缺失均静默回退；循环引用 / BigInt 写入返回 false；`__proto__` 键不污染原型。小观察：`setStorage(k, undefined)` 返回 true 但写入字符串 `"undefined"`，读回为 fallback；现有调用方不写 undefined，未改。 |
| `src/utils/localDate.js` | 未发现真实 P1/P2。跨午夜、闰日 2024-02-29、非闰年 2025-02-28、月末、跨年在多时区下均按本地日输出；非法 Date / 非法字符串 / null 回退当天。已知语义：`'YYYY-MM-DD'` 纯日期字符串按 JS 规范解析为 UTC 午夜，在负时区会落到前一天；检索全部 50 处生产调用，均传 Date / 时间戳 / now()，无纯日期字符串调用，故不改并在单测中锁定现状。数字 `0` 视为 epoch 毫秒。 |

## 新增单测

- `src/character/yinLipSyncEdgeGuard.test.js`
- `src/utils/storageAndLocalDateEdgeGuard.test.js`

未标已验，待人工确认。
