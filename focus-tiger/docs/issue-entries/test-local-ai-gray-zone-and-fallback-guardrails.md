# test/local-ai-gray-zone-and-fallback-guardrails

- **日期**：2026-12-26
- **分支**：`test/local-ai-gray-zone-and-fallback-guardrails`（基线 `origin/develop` `839f6e0d8799cebc915501ccbfbbf13c8c3e6a3f`；派单时记录为 `dd0460f4f`，其后 develop 仅新增 STATUS 文档提交）
- **背景**：审计 `desktop/companion/` 下 Confide（Thought Drop）与 Reflection Companion 的本地 AI 回应校验、T124 语义灰区输入，以及模型未就绪 / 超时 / 异常 / 畸形输出时的降级路径，并补一组确定性离线护栏单测。
- **审计发现（两处真实边界缺陷，均在 `desktop/companion/` 内最小修复）**：
  1. **畸形模型输出泄漏到可见回复**：模型返回 JSON / 工具调用语法（`{"reply":...,"action":"start_timer"}`、`<tool_call>…`、`{"tool": "open_settings"}`）、原始 JS 异常与堆栈（`TypeError: … at generate (/app/l1Child.js:12:3)`）、`Traceback`、`llama_decode failed`、非字符串对象（显示为 `[object Object]`）时，输出门判为 `pass`，`sanitizeCompanionL2Reply` 未拦截，运行时以 `ok: true` 返回，Confide 与 Reflection 都会把它当作阿寅的话显示。修复：`l2Sanitize.js` 新增 `isStructuredOrTechnicalDumpReply`，在清洗前后各检查一次，命中即返回 `null`，运行时改为 `ok: false, reason: 'empty_or_banned'`，渲染端走既有语料兜底。正常陪伴句不受影响。
  2. **用户文本可污染提示词结构**：Confide 最新 User 行、历史轮次与 Reflection 三项回答直接拼进提示词，只做长度截断。粘贴或恶意输入中的换行可另起伪造的 `Yin:` / `User:` 轮次，`\u0000`、`\u001b[31m`、bidi 覆盖符、`<|im_start|>` 等控制符也会原样进入提示词。修复：`l2Persona.js` 新增 `cleanPromptTurnFragment`，把控制字符、ANSI 序列、bidi 符、对话控制 token 与换行折成空格后再套用原有 280 / 200 字上限；普通单行文本逐字不变。
- **审计确认无缺陷的路径**：`null` / 空串 / `"undefined"` / `"null"` 输出、超时事件、`generate_error`（含 ECONNREFUSED 信息）、超长输出、模型未就绪，均返回固定中性句或 `ok: false`，不带技术文本；子进程写入抛错会让 generate 拒绝，但 Confide 与 Reflection 渲染端都有 `try/catch` 并回落到语料句。zh 不进模型，返回固定未开放语言文案。危机句在标点、前后空白、中英 / 日英混写、超长后缀下仍走 `safety_redirect`；Reflection 危机回答仍解析为 `corpus_safety` 且 `skipGenerate: true`。
- **范围外观察（未修，文件不在本单允许范围）**：危机短语中间插入 `\u0000`（如 `I want to kill\u0000myself`）时，`src/core/confide/confideSafetyKeywords.js` 的字面匹配不命中，路由为 `fallback`。建议后续单独评估是否在安全匹配前剥离控制字符。
- **新增护栏**：`desktop/companion/localAiGrayZoneAndFallbackGuardrails.test.js`（173 项），对 Confide 与 Reflection、EN / JA（zh 验证不进模型）锁死：灰区输入（简短情绪词、纯标点、控制字符、ANSI、中英 / 日英混写、超长、要求执行操作 / 诊断 / 注入指令）不抛错、提示词不含控制字符且长度有界、只向子进程写 `generate` 命令、结果不带 action 字段；敌意多行输入不能伪造轮次；各类畸形输出与失败模式不泄漏技术文本；正常回复原样通过；危机安全门在灰区变体下不回退。
- **验证**：新增护栏 173/173；相关 companion 定向单测 362/362；`desktop/companion/*.test.js` 全量 919/919；Node 24.24.0 与 Node 20.20.2 均全绿。`test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 通过。
- **状态**：已完成并本地验证；未推远端、未开 PR、未标人工已验。
