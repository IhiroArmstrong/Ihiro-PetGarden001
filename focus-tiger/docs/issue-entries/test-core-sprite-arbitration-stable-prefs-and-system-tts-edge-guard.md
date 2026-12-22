---
ledger: 精灵通道仲裁、稳定偏好与系统 TTS 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-sprite-arbitration-stable-prefs-and-system-tts-edge-guard

基线：`origin/develop` `7d81d0aeb`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/spriteChannelArbitration.js` | 未发现真实 P1/P2。null / 非对象入参、未知 intent/source、`__proto__` / `constructor` 等原型键均回落 `keep`；Focusing / Celebrate 只放行 Focusing 下的 2B long-away wake；Honesty 流程与 overlay 拦截非 ceremony 来源；session-end 家族拒绝 cloak；payment thanks 可让 DORMANT 退出；parrot 让位于 DORMANT 与 first-paint 占用；NaN / Infinity / 负数 hiddenMs、非法 now 被归一；`releaseRiseHoldOccupancy` 幂等且不改其它占用。 |
| `src/core/stableBreathCompanionPrefs.js` | 未发现真实 P1/P2。损坏 JSON / 非对象状态回默认；非法或原型键 companion mode 回 stay；非正数 / 非有限 breath minutes 被丢弃；配额写失败不抛错，依赖 `stablePrefsStore` 的 pending 机制在本会话内继续累计并可晋升。小观察：存储里 breath minutes 为有限正数但不在选项集 [1, 3, 5, 10, 20]（如 999、2、1.5）时，`resolveStableBreathMinutes` / `resolveHighlightBreathMinutes` 会原样返回；目前生产代码没有任何调用方读取这两个高亮函数（`resolveStableBreathL2Fact` 仅被 import 未调用），`noteBreathMinutesChipChosen` 只影响是否记为有效改选，故不改，留作后续归一候选。 |
| `src/core/stablePracticeConfigPrefs.js` | 未发现真实 P1/P2。损坏 JSON / 错误形状 / 空白 signature 解析为 null；原型键 signature 仅作为普通字符串保留，不污染原型；null / 原始类型 recipe 不抛错并生成字符串 signature；配额失败被隔离；非法 reject 时间戳回落到当前时间并进入抑制期；过期配置读取时清除。 |
| `src/core/systemTtsAnnouncements.js` | 未发现真实 P1/P2。空 / 空白文本、开关关闭、缺 bridge 均不派发；同一 cue 只播一次，reset 后可再播；因缺 bridge 未派发的 cue 不会被记为已播，之后可补播；focus end 在 elapsed 为 NaN / 负数 / 缺失时回落通用结束语；损坏偏好存储保持关闭；呼吸相位提示恒为 false。小观察：focus end 的 cueId 为 `focus-end:${Date.now()}`，同一毫秒内连续两次调用第二次会被去重；生产调用点（结束一次专注）不会在同一毫秒触发两次，未改。 |
| `src/core/systemTtsBridge.js` | 未发现真实 P1/P2。缺 bridge、desktopShell getter 抛错均降级返回 false / null；空文本不派发；异常 locale 映射 en-US，ja* 映射 ja-JP；新播报抢占旧播报（旧句记 stopped，旧句迟到结算被忽略）；stop 幂等，stopped 只发一次；bridge.speak 同步抛错 / reject / `ok:false` 记 error，`superseded` 记 stopped，bridge.stop 抛错仍继续播报；监听器抛错不影响生命周期。 |
| `src/core/systemTtsPreference.js` | 未发现真实 P1/P2。默认关闭；缺存储、损坏 JSON、非布尔真值均视为关闭；配额失败、静默 no-op 写入、回读抛错均返回 `saved: false`，不假报成功；正常写入回读一致。 |

## 新增单测

- `src/core/spriteArbitrationStablePrefsAndSystemTtsEdgeGuard.test.js`（35 条）

双 Node（Node 20 与 Node 24）定向运行：新增 35 条 + `localStateKeyLiteralScan.test.js` + 6 个模块既有单测，共 103/103 通过。

未标已验，待人工确认。
