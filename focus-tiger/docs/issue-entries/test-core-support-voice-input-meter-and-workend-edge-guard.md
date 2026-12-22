# test/core-support-voice-input-meter-and-workend-edge-guard — 赞助卡片呈现 / 可见文本防毒 / 语音输入桥 / 电平表 / 下班时间偏好边界审计补测

- 日期：2026-12-22（Asia/Shanghai）
- 基线：origin/develop `7d81d0aeb`
- 分支：`test/core-support-voice-input-meter-and-workend-edge-guard`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

## 审计模块

| 模块 | 结论 |
| --- | --- |
| `src/core/supportModalLead.js` | 无真实 P1/P2。缺字段、非数字、负数回退为茶卡优先；数字字符串 / Infinity / 正小数视为已练习；两种卡片顺序均为同样三张卡且冻结。本模块不涉及 locale。 |
| `src/core/supportPaidCardPresentation.js` | 无真实 P1/P2。64 种布尔组合全部满足不变量（Pro 与 add-on 互斥、桌面壳不显示 Web 本地 AI 提示等）；非布尔真值按严格 `=== true` 处理，不会误判为已购。本模块不涉及价格 / 币种。 |
| `src/core/visibleTextPoison.js` | 无真实 P1/P2。空串 / nullish / 非字符串标量干净；对象会 stringify 成 `[object Object]` 并被正确标记；整词匹配不误伤 banana 等正常词；正则无 g 标志，不会跨调用残留 lastIndex；零宽字符夹在词首仍能识别，插入词中则该词不再是泄漏 token。 |
| `src/core/voiceInputBridge.js` | 无真实 P1/P2。缺 bridge / 非对象 / desktopShell getter 抛错均返回 null 且不抛；入口显示需桌面运行时 + bridge + 有限且足够宽的视口；转写写入对空文本不改字段，非有限 maxLength 不截断；locale 映射对大小写、下划线、垃圾值稳定。启停并发与退订由 UI 层（VoiceInputChrome 等）管理，本模块为纯 helper。 |
| `src/core/voiceLevelMeter.js` | 无真实 P1/P2。NaN / ±Infinity / 负数 / 缺失 / 非数字一律 0；静音阈值以下为 0；超界钳到 1；输出始终有限且在 [0, 1]，随 RMS 单调不减。 |
| `src/core/workEndPreference.js` | 无真实 P1/P2。损坏 JSON / 错误形状 / 读抛错均视为未设置；字符串数字、小数、越界时钟被拒绝；配额失败时 set / clear / 标记均返回 false，旧值保留，不假报成功；跨日：当天已提示则 daily-cap，次日零点后未到时间 before-time，次日到点重新可提示；非法 Date 不提示。 |

## 观察（非 bug / 未改）

- `shouldLeadSupportModalWithTea(null)` 与 `supportPaidCardPresentation(null)` 在显式传 `null` 时抛 TypeError（默认参数只覆盖 `undefined`）。现有调用方（`main.js` 传入聚合对象、`SupportYinModalUI.js` 传入对象字面量）不会传 null，故不视为真实 bug，未改源码。
- `formatWorkEndClock` 对未归一化对象会输出 `undefined:xx`；调用方均先经 normalize 或来自已校验偏好，未改。

## 测试

- 新增 `src/core/supportVoiceInputMeterAndWorkEndEdgeGuard.test.js`：30 项，全部通过；无 `.skip`，未使用 `mock.module`，测试中未出现存储 key 字面量（均通过导出常量引用）。
- 双 Node（Node 20.20.2 与 Node 24）定向单测：新增 + 既有 5 个相关单测 + `localStateKeyLiteralScan.test.js` 全绿。
- `npm run check:bundle-prepush`：通过。
