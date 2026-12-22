---
ledger: 语音时长 / 结果 / 音量表 / 产品词库与 Why Samatia 卡片动作 6 核心模块边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-voice-helpers-and-why-samatia-deck-edge-guard

基线：`origin/develop` `7d81d0aeb`。未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/voiceCommandDuration.js` | **P2 修复 ①（错误时长被直接开始）**：归一化会把 `.`、`,`、`-` 替换成空格，导致 `focus for 2.5 hours` 被解析成 300 分钟、`focus for 1,440 minutes` 被解析成 440 分钟、`focus for -5 minutes` 被解析成 5 分钟、`focus for 25-30 minutes` 被解析成 30 分钟，并作为 `start_fixed` 直接开始专注，违背 Brief「不静默猜」。修复：在原始语句上检测「数字.数字 / 数字,数字 / 以 .数字 开头的小数 / 负号+数字 / 数字-数字区间」，命中则返回 `refuse / ambiguous`；`25-minute`、句末句号、`Mr.` 等正常写法不受影响。**P2 修复 ②**：正则已收录 `twenty five`，但 `WORD_NUMBERS` 漏了 `twentyfive`（有 `fortyfive`），导致 `focus for twenty five minutes` / `twenty-five` 被判 ambiguous；补上 `twentyfive: 25`。空/非字符串、非英语、0 分钟、>24 小时、超长数字串、冲突时长、原型键均正常。小观察未改：`half an hour` / `an hour and a half` 仍按 60 分钟（"half" 不在词表，属未支持说法）；带空格的 `2 . 5 hours` 仍按 300 分钟。 |
| `src/core/voiceCommandOutcome.js` | 未发现真实 P2。空/空白/假值转写 → `empty`；对象转写降级为 refuse；未知 kind、缺 kind、原型键 kind 的 locale key 均回退 `VOICE_COMMAND_REFUSE_UNKNOWN`。上面时长修复经此模块体现为 `refuse / ambiguous`。小观察未改：`voiceCommandOutcomeLocaleKey(null)` 会抛错，但唯一调用方总是传入 outcome 对象。 |
| `src/core/voiceLevelMeter.js` | 未发现真实 P2。纯映射函数，无定时器 / 动画帧，不存在泄漏；NaN / ±Infinity / undefined / null / 非数字字符串 / 负数均返回 0，输出恒在 0–1 且随 RMS 单调。小观察未改：传入 Symbol / BigInt 时 `Number()` 抛错，但调用方只传麦克风 RMS 数值，生产不可达。 |
| `src/core/voiceProductLexicon.js` | **P2 修复**：同音词表是普通对象，按小写 token 取值时 `constructor` 命中 `Object.prototype.constructor`，Speak-to-type 与 Yin 语音入口会把用户说的 "constructor" 写成 `function Object() { [native code] }`。修复：只取自有键，并要求映射值为非空字符串。大小写、所有格、连字符、换行、部分词（ian2）、常见词（in / inn / yen）、正则特殊字符、多语文本、空/非字符串输入均正常。 |
| `src/core/whySamatiaDeckActions.js` | 未发现真实 P2。字符串、负数、NaN、null、小数等畸形页码返回 null；P1 时长为 5（若在 chip 选项中）否则回退默认值，重复调用结果稳定。 |
| `src/core/whySamatiaDeckColdStartHandlers.js` | 未发现真实 P2。纯分发函数，无事件绑定，不存在重复绑定；未知 / 原型键 / 畸形 CTA id 返回 false 且不调用 deps；回调抛错原样向上传递，不影响后续分发；重复触发按调用次数分发（去重由 UI 负责）。`isColdStartBrowseChoice` 对大小写、空白、原型键、非字符串均返回 false。 |

## 新增单测

- `src/core/voiceHelpersWhySamatiaDeckEdgeGuard.test.js`：42 例，覆盖上述 6 个模块；其中针对两处修复的用例在修复前失败、修复后通过。测试不使用任何存储键，无 `focus-tiger.*.v1` 字面量。

## 验证

- 新测试 + 既有相关测试（voiceCommandDuration / voiceCommandOutcome / voiceLevelMeter / whySamatiaDeckActions / whySamatiaDeckColdStartHandlers / whySamatiaDeckColdStartWire / voiceInputBridge / yinVoiceCommandEntry / coldStartBrandLineSpeech / whySamatiaDeckCoverPage）+ `localStateKeyLiteralScan.test.js`：Node 24.24.0 与 Node 20.20.2 均 146/146 通过。
- `npm run check:bundle-prepush`：见提交记录。
