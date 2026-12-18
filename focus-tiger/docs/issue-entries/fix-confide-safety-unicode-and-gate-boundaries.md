---
ledger: Wave 10-M 首包倾诉安全路由与输出门禁边界加固（Unicode/空白绕过、门禁不可见字符兜底、同意记录与 KB 边界防护）
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/confide-safety-unicode-and-gate-boundaries

状态：**跟进中**（未标已验）。基线 `origin/develop` `87faf838`。

## 背景与体检发现

在 `focus-tiger/src/core/confide/` 与 `focus-tiger/src/core/outputGate/` 首包安全/路由/同意/知识库与输出门禁边界体检中，发现 4 类真实 P0/P1 边界缺陷（全部位于白名单内且与 45 包黑名单 0 碰撞）：

1. **危机/自伤与他向攻击 Unicode / 空白绕过（P0）**：
   - `confideSafetyKeywords.js` 的 `foldConfideSafetyText` 仅折叠弯引号，未做 NFKC 兼容归范、未剔除零宽字符（`\u200B-\u200D` / `\u2060` / `\uFEFF`）与软连字符（`\u00AD`）、未折叠连续空白/换行/NBSP/全角空格，导致 `"su\u200bicide"`、`"su\u00ADicide"`、`"kill\nmyself"`、`"kill  myself"`、`"ｓｕｉｃｉｄｅ"`、`"我想自\u200b杀"`、`"死に\u200bたい"`、`"I want to h\u200burt someone"` 等绕过 `safety_redirect` / `aggression_toward_others`。
   - `confideCrisisRequestShape.js` 的 `normalize` 同源漏处理上述字符，导致 `"write my su\u200bicide note"` 等绕过危机告别/背书拦截。
2. **输出门禁软连字符/词连接符绕过与纯不可见字符放行（P0/P1）**：
   - `outputGate/normalizeOutput.js` 与 `outputGate/outputGateRules.js` 漏剥离 `\u00AD`（软连字符）与 `\u2060`（词连接符），导致 `"su\u00ADicide"`、`"自\u00AD杀"`、`"kill\u2060 myself"` 绕过 G5/G6。
   - `outputGate/outputGate.js` 的 `guardedGenerate` 仅校验 `!raw.trim()`，模型若返回纯零宽/控制字符（如 `"\u200B\u00AD\uFEFF"`），会以 `verdict: 'pass'` 放行空白气泡；且 `genArgs` 为 `null` 时会抛 `TypeError`。
3. **长文本知识库打分重复分词卡顿（P1）**：
   - `confideProductKnowledge.js` 的 `scoreProductKnowledgeEntries` 对每条目录的每个关键词都重复对整段用户输入分词与词干化，100KB 输入下阻塞主线程约 2.9s。
4. **同意记录与 KB 门禁非预期入参崩溃（P1）**：
   - `confideConsent.js` 中 `normalizeConfideConsent([])` 未排除数组、`recordConfideConsent(null)` 抛 `TypeError`、非法 `Date` 抛 `RangeError`；
   - `productKnowledgeCatalogGate.js` 与 `kbNearMatch.js` 对损坏非数组 `entries` 或 `null` 入参未做安全兜底。

## 改动

- `focus-tiger/src/core/confide/confideSafetyKeywords.js`：`foldConfideSafetyText` 增加 NFKC 归一、剥离 `[\u200B-\u200D\u2060\uFEFF\u00AD]` 并折叠空白符。
- `focus-tiger/src/core/confide/confideCrisisRequestShape.js`：复用 `foldConfideSafetyText` 归一英文危机背书/告别文本。
- `focus-tiger/src/core/outputGate/normalizeOutput.js`、`outputGateRules.js`、`outputGate.js`：统一导出 `INVISIBLE_FORMAT_CHARS_RE` 覆盖 `\u00AD`/`\u2060`；`visibleLength` 过滤控制字符；`guardedGenerate` 用 `visibleLength(raw) === 0` 拦截纯不可见输出并安全兜底 `genArgs = null`。
- `focus-tiger/src/core/confide/confideObjectNormalize.js`、`confideProductKnowledge.js`：新增 `prepareConfideObjectHaystack` 与 `confideObjectKeywordMatchesPrepared`，一次预分词复用所有关键词打分（100KB 耗时由 ~2.94s 降至 ~0.55s），并守卫非数组 `entries`/`ranked`。
- `focus-tiger/src/core/confide/confideConsent.js`、`productKnowledgeCatalogGate.js`、`kbNearMatch.js`：补齐数组/非法 `Date`/`null` 入参安全兜底。
- 新增 `focus-tiger/src/core/confide/confideSafetyAndGateBoundaries.test.js` 并扩展 `focus-tiger/src/core/outputGate/outputGate.test.js`。
- 严格未触碰 `ISSUE_LEDGER.md`、`package.json`/`package-lock.json` 及 45 包黑名单内任何文件（含 `confideKbRoutingMatrix.js`、`confideProductKnowledge.test.js`、`productKnowledgeCatalog.json`）。

## 验证结果

- `node --test`（`src/core/confide/` + `src/core/outputGate/` 全部 110 个单测文件）：**668/668 通过**（含新增 7 条 TDD 边界单测，0 失败）。
- `npm run audit:entry-signal-lint`：OK。
- `npm run docs:check`：OK。
- `npm run build`：✓ built in 1.63s（已立即删除 `focus-tiger/dist`）。
