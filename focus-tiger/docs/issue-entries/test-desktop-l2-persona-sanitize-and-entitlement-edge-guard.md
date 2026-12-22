---
ledger: 桌面端本机 AI L2 人格 / 回复清洗 / 输出门禁 / 状态 / 权益门禁边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端本机 AI：L2 人格、回复清洗、输出门禁桥、L1 状态与主进程权益门禁边界审计

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `0830bd915`。零 Chromium、零 Vite、纯 Node 离线。新增 6 个独立 `*EdgeGuard.test.js`，不改任何已有测试文件；与 `/workspace/next-batch-bundles/` 现有 33 个 bundle 改动文件交集为 0。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/companion/l2Sanitize.js` | 发现 3 处真实边界缺陷，已做最小修复（见下）。其余稳健：配对的 `<think>`/`<thought>` 块（含大小写）会被移除；开头的 `Yin:` / `Yin：` / `寅：` 前缀会剥掉；`Assistant:` / `User:` 角色前缀、占位符 `Yin: <response>`、控制 token 后接 CoT 都判为泄漏并回 `null`；空串 / 纯空白 / `null` / `undefined` 回 `null`；重复上一句、单词敷衍回复回 `null`；`en` 与 `ja` 文字系统不符时回 `null`。 |
| `desktop/companion/l2Persona.js` | 发现 1 处边界缺陷，已做最小修复（见下）。其余稳健：用户文本截到 280 字，历史每行截到 200 字，历史最多保留 8 行；非数组 history / memorySummaries / patternInsights 被忽略；非法 `maxRows`（NaN / 负数 / Infinity / 字符串）回默认 8；反思答案为空时给出明确的空答案句；history 输入不被修改。 |
| `desktop/companion/l2PromptAdapter.js` | 稳健，只补测试。`qwen` 加 `/no_think` 前缀，`gemma` 与未知 family 不加；空 parts 时 qwen 只回前缀；模型路径按 basename 优先、兼容 Windows 分隔符、不区分大小写；名字同时含 qwen 与 gemma 时回 fallback；显式合法 `promptFamily` 优先。 |
| `desktop/companion/outputGateBridge.js` | 稳健，只补测试。只是把 `src/core/outputGate/` 的同名函数原样再导出（测试校验引用相同）。生成器返回空 / 空白 / `null` / 非字符串、同步或异步抛错、缺少 generate、参数为 `null` 时，一律回 `generator_failed` 加中性兜底句，不会 reject；超长输出被换成中性兜底；未注册 path 回 `unregistered`；`ja-JP` / `zh` 等未覆盖 locale 回 `uncovered_language` 且不调用生成器；非字符串 locale 按 `en` 处理。 |
| `desktop/companion/l1Status.js` | 稳健，只补测试。progress 的 NaN / 负数 / Infinity / 非数字保持旧值，数字字符串会被转换；ready 状态下忽略 progress，也不会被迟到的 downloading / loading 降级；embedding 影子阶段、未知阶段被忽略；loading / idle / unloading 清空进度计数；`generated` / `generate_error` 原样返回快照（`generateEnabled` 由 runtime 叠加）；输入 status 不被修改；NDJSON 解析对空行、非法 JSON、非对象一律回 `null`，JSON 里的 `__proto__` 键不会污染原型。 |
| `desktop/companion/companionMainEntitlementGate.js` | 稳健，只补测试，未发现绕过或误杀。存储 JSON 里的 `__proto__` 键不能授予 add-on 或 Pro；已撤销（`active:false`）的 add-on 拒绝；过期且超出宽限的 Pro 拒绝，但若同时有有效 add-on 则放行；一个键损坏不影响另一个键的有效权益（与渲染端口径一致）；payload 里额外的 `entitled` / `paid` 字段被忽略；存储值为对象 / 数组等非字符串时拒绝；时钟不是函数时拒绝且不抛错；`executeJavaScript` 同步抛错、返回 JSON 字符串、读取后窗口被销毁，都回 `false`。 |

## 本刀最小修复

1. **`l2Sanitize.js`：未闭合 / 孤立的思考标签泄漏推理文本。** 原来只删配对的 `<think>…</think>`，再删掉剩余的标签本身。因此 `<think>reasoning…`（没有闭合）会把推理原文留给用户；`reasoning…</think> reply` 会把前面的推理留下；嵌套 `<think>a<think>b</think>c</think>` 会留下 `c`。修复：配对块反复删除直到稳定；剩下孤立的 `</think>` 时，丢弃它及之前的内容；剩下未闭合的 `<think>` 时，丢弃它及之后的内容。未闭合且前面没有正文时结果为空，清洗返回 `null`，走已有的语料兜底。
2. **`l2Sanitize.js`：不可见控制字符原样进入回复。** NUL / C0（tab、LF、CR 除外）、DEL、C1、双向文本控制符（U+200E/200F、U+202A–202E、U+2066–2069）和正文中间的 BOM 原来都会保留。修复：在清洗开头去掉这些字符。emoji 用的 ZWJ（U+200D）和变体选择符不动。
3. **`l2Sanitize.js`：日文超长回复截断可能切断 emoji。** 超过 `L2_MAX_REPLY_CHARS`（160）时按 UTF-16 码元切片，日文没有空格，后面的「去掉最后一个词」不起作用，截在 emoji 代理对中间就会留下孤立的高位代理（例如 159 个假名后接 🐯）。修复：切片后如果末尾是孤立的高位代理，就去掉它。
4. **`l2Persona.js`：原型链上的 locale 名泄漏进提示词。** `LANG[locale]` 会取到 `Object.prototype` 上的属性，`locale` 为 `'toString'` / `'constructor'` / `'valueOf'` 时提示词变成 `Reply in function … [native code]`，为 `'__proto__'` 时变成 `Reply in [object Object].`；非字符串数组 `['ja']` 会被当成 `'ja'`。修复：只认 `LANG` 自有键且必须是字符串，否则回退 English。正式路径上 `l1Runtime` 会先拦下未覆盖的 locale，所以用户路径触发不到，但属于明确的非法 locale 回退错误。

## 观察项（未改代码，只记录）

- `l2Sanitize.isTargetLocaleMismatch` 与 `l2Persona` 都按精确的 `'en'` / `'ja'` 匹配：`'ja-JP'`、`'en-US'` 不会触发文字系统检查，`'ja-JP'` 的提示词回退 English。正式路径中 `isCoveredUserLocale` 只接受精确的 `'en'` / `'ja'`，`'ja-JP'` 在生成前就被判为未覆盖语言，所以产品路径不受影响。
- `sanitizeCompanionL2Reply(raw, null)`、`buildCompanionL2Prompt(null)`、`buildReflectionCompanionPrompt({ answers: null })`、`joinL3PromptLines(null)` 会抛 `TypeError`（默认参数只对 `undefined` 生效）。现有调用方总是传对象或省略参数，未改。
- `sanitizeCompanionL2Reply` 对非字符串输入会先 `String()`：数字 `42` 会作为 `"42"` 通过，对象会变成 `"[object Object]"`。调用方传入的都是字符串。
- `l2Sanitize` 仍保留全角冒号的 `Assistant：` 前缀（泄漏检测只认半角 `:`）。影响很小，未改。
- `l1Status.applyCompanionEvent(null, …)` 会返回缺少部分字段的快照；runtime 启动时总会先 `createCompanionStatus()`。
- 权益门禁：`periodEndsAt` 在未来时，即使 `subscription.active` 为 `false` 也算有效（以到期时间为准）；`lastVerifiedAt` 在很远的未来时，离线宽限会一直有效。这与渲染端 `resolveSubscriptionEntitled` 的规则一致，而且本地存储本来就不防篡改，按现状记录。
- 权益快照如果从原型链继承 `ok` / `companionEntitlement` 也会被读取；`executeJavaScript` 的返回值是结构化克隆出来的普通对象，不会出现这种形状。

## 新增测试

| 文件 | 用例数 |
|---|---|
| `desktop/companion/l2SanitizeEdgeGuard.test.js` | 32 |
| `desktop/companion/l2PersonaEdgeGuard.test.js` | 44 |
| `desktop/companion/l2PromptAdapterEdgeGuard.test.js` | 11 |
| `desktop/companion/outputGateBridgeEdgeGuard.test.js` | 14 |
| `desktop/companion/l1StatusEdgeGuard.test.js` | 21 |
| `desktop/companion/companionMainEntitlementGateEdgeGuard.test.js` | 21 |

新增用例合计 143。没有使用 `mock.module`，也没有 `skip`。

## 验证记录

- 新增 143 个用例加 6 个模块的已有相关测试共 356 个：Node 24 与 Node 20（v20.20.2）都是 356/356 通过，0 失败，0 跳过。
- 覆盖率（Node 24，全部相关测试）：`l2Sanitize.js` 行 97.90% / 分支 87.08% / 函数 91.18%；`l2Persona.js` 100% / 98.44% / 100%；`l2PromptAdapter.js` 100% / 96.55% / 100%；`outputGateBridge.js` 100% / 100% / 100%；`l1Status.js` 100% / 100% / 100%；`companionMainEntitlementGate.js` 100% / 100% / 71.43%（存储替身的 `setItem` / `removeItem` 是空实现，未调用）。
- `npm run check:bundle-prepush`：见交付回报。
- 不标已验，不替 Armstrong 拍板。
