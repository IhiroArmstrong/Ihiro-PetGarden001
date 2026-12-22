# 桌面伴侣对话序列、危机确认、语义缓存、Stage 2b 约束、Prompt 适配与 L0 指标边界审计 + 边界单测（test/desktop-companion-chat-crisis-cache-prompt-and-metrics-edge-guard）

- 日期：2026-12-22（北京时间）
- 分支：`test/desktop-companion-chat-crisis-cache-prompt-and-metrics-edge-guard`
- 基准：`origin/develop` = `85090645a`
- 范围：6 个 `focus-tiger/desktop/companion/` 模块只读审计 + 新增 1 个定向单测文件 + 本记录；未改业务源码；未改 `ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`l1Runtime.js`、`l2Persona.js`、`l2Sanitize.js`；未触碰 `/workspace/next-batch-bundles/` 现有 bundle 已占用的文件。
- 状态：待人工验收（不标已验）。

## 审计结论

| 模块 | 审计结论 | 修复 |
|---|---|---|
| `l1ChatSequence.js` | 未发现真实 P2。该模块是 llama context/sequence 回收，不是对话文本拼接。`No sequences left` 以 Error 或字符串抛出都能识别并只重建一次 context；非池错误原样抛出；dispose 抛错被吞掉且可重复调用；非 gemma 家族不加载 `node-llama-cpp` wrapper。缺 opts 时抛 TypeError，调用方均传对象。 | 无（仅补测） |
| `l1RhetoricalCrisisConfirm.js` | 未发现新的真实 P2。空/空白/非字符串 → `uncertain`（仍转介）；硬自伤表述优先于修辞习语；日语自指表述（死にたい 等）不会被判为 rhetorical。**已知待产品拍板项（此前 `l1RhetoricalCrisisConfirmEdgeGuard.test.js` 已记录，本次不改）**：修辞习语排在软自伤表述之前，例如 `I want to die lol dying to see the movie`、`笑死，我想死` 判为 `rhetorical`，会抑制安全转介。是否调整优先级需产品决定。与 renderer 副本在抽样输入上保持一致。 | 无（仅补测并记录） |
| `l1SemanticLiveCache.js` | 未发现真实 P2。该模块是一次性复用判定，没有 TTL / LRU / 向量，因此不存在时钟回拨或 NaN 向量路径。非 ok、原始值、数组缓存一律不复用；非字符串/空白查询文本不复用；有上一轮时要求缓存带 `semanticResultWithPrior`；`__proto__` 等原型键文本按字面比较，不污染原型。`query` 显式传 `null` 且缓存存在时会抛 TypeError，但运行时 `l1Runtime.js` 始终传入对象字面量，不构成线上问题。与 renderer 副本一致。 | 无（仅补测） |
| `l1SemanticStage2bTextConstraints.js` | 未发现真实 P2。空/非字符串输入放行且不抛错；45 条冻结负控句（含多余空白）全部命中且优先返回 `negative_control`；原型键字符串不会被当作负控；跨分句的功能词不能救回回忆分句；英文按词边界匹配；20 万字符级长文本在毫秒级完成。 | 无（仅补测） |
| `l2PromptAdapter.js` | 未发现真实 P2。basename 优先于目录名，支持 Windows 分隔符；非字符串/空白/原型键路径回退 fallback；显式合法 `promptFamily` 优先，非法值回落到路径推断；`resolveHoldPromptFamily(null/undefined)` 安全。`joinL3PromptLines` 对 null/非数组抛 TypeError，既有边界测试已记录且调用方恒传数组；换行与控制字符原样保留，清洗由 `l2Sanitize.js`（本刀禁改）负责。 | 无（仅补测） |
| `l0Metrics.js` | 未发现真实 P2。`rssMb` / `tokensPerSecond` 对 NaN、Infinity、负值返回 0；`summarizeFrameIntervals` 过滤非有限与负样本，空/非数组/全无效输入返回全 0，p95 始终落在 [min, max]，不改入参。观察项（非 bug 级）：`evaluateL0Verdict` 对 NaN 指标（如 `ttftMs: NaN`）不计入失败；生产探针的 ttft 来自时间差、tokens/s 已经过 `tokensPerSecond` 归零，实际不会产生 NaN，故仅记录。 | 无（仅补测） |

## 新增测试
`desktop/companion/chatCrisisCachePromptAndMetricsEdgeGuard.test.js`（48 例，纯 Node、离线、不加载 node-llama-cpp、无 mock.module、无 skip）：
- 对话序列回收：池错误识别、dispose 幂等与吞错、缺 opts、字符串抛出的池耗尽、异常 context、createContext 失败、非 gemma 不加载 wrapper、旧会话 dispose 抛错仍可开新会话。
- 危机确认：日语自指表述、异常输入、超长文本、重复调用与空白、已知优先级观察项、与 renderer 副本一致。
- 语义缓存：文本/上下文匹配、非 ok 缓存、非字符串查询、上一轮要求、上下文缺省、原型键、null query、不可变性、与 renderer 副本一致。
- Stage 2b 约束：空/非字符串、归一化、全部负控句、原型键、中英回忆判定、同句功能词、跨句不救回、词边界、标点/零宽/超长、确定性。
- Prompt 适配：默认 lead、原文保留、非字符串片段、非数组抛错、basename 优先、回退、hold 家族解析。
- L0 指标：rss/tokens 非法值、空与无效帧间隔、p95 范围、不改入参、阈值边界、失败原因顺序、fails 数组不共享。

## 验证
- Node 20 与 Node 24 定向单测：见交付回报。
- `npm run check:bundle-prepush`：见交付回报。
