---
ledger: Local AI 生成加付费门槛（Thought Drop 第 3 层 + read-hybrid）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/local-ai-paid-entitlement-gate · Local AI 生成加付费门槛

基线：origin/develop 07b8c70fc（已含 PR #2349 刀 1 Local AI 恢复与卡内「Local AI replies」开关；未基于 PR #2348）。依据 PO（Armstrong）2026-12-21 10:43 UTC+8 拍板（Grokie 转达）：免费用户不允许使用 Local AI 自动生成回答。零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md / TEST_TRACKER.md 已有行。

## 改动

1. **付费判定复用**：`src/ui/ConfideToYinUI.js` 新增 `_localAiPaidEntitled()`，直接调用 `companionEntitlement.isCompanionEntitled()`（Pro 订阅有效 或 终身加购 `companion.addon.lifetime` 有效）；读取抛错时按未付费处理。
2. **第 3 层生成**：`wantGenerate` 在开关条件之后 AND `_localAiPaidEntitled()`。未付费时走原有 `!wantGenerate` 语料固定句回复，不弹错误，不使用 `confideOpenBlockedFeedback.js` 的 `ENTITLEMENT_BLOCKED_COPY`，不加购买引导文案。
3. **不加载模型**：`_syncGenerateLayerForViewport` 在未付费时隐藏生成层并提前返回，不调用 `ensureReady`（开卡 `ensure: true` 与开关 change 两条路径都经过这里）。
4. **卡内开关**：`_syncLocalAiToggleVisibility` 对未付费用户隐藏「Local AI replies」开关。
5. **read-hybrid**：`mayUseConfideReadHybrid` 新增 `companionEntitled` 与 `localAiRepliesEnabled`，默认 false（调用方不传即不走模型，fail closed）；UI 传入 `_localAiPaidEntitled()` 与 `_localAiRepliesEnabled()`。不满足时退回正则 / 固定路由；模型原文仍不展示给用户。
6. **单测**：新增 `src/ui/ConfideToYinUI.localAiPaidGate.test.js`（行为测试，驱动真实 ConfideToYinUI：免费开卡不 ensureReady、开关隐藏；免费发送不 generate、不 classifyReadTool；Pro 与终身加购可 generate；Pro 但开关关时不 generate、不 classify；Pro 且开关开时记忆问句到达 classify）与 `src/core/confide/thoughtDropLocalAiPaidGate.test.js`（权益判定 + 源码接线 + read-hybrid 门槛）。`confideReadHybrid.test.js` 正向用例补传两个新参数。

## 边界

- 桌面主进程 `desktop:companion-generate`（及 `desktop:companion-classify-read-tool`）目前仍不校验付费；本刀只在渲染层拦截。
- 未改 Reflection Companion（`TigerReflectionMoment.js`、`reflectionCompanionValidation.js`）、`outputGate.js` 语言列表、`src/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 待人工

Electron 宽屏 Thought Drop：免费用户发送普通句只见固定句、无模型下载、卡内无 Local AI 开关；Pro / 终身加购用户行为与之前一致。未做浏览器模拟点击。
