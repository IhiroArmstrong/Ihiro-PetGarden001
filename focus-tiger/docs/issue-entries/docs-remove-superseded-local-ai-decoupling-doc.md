---
ledger: 删除已被长期防耦合架构守则替代的旧 Local AI 解耦文档
kind: progress
status: 待合入
updated: 2026-12-27
---

# docs/remove-superseded-local-ai-decoupling-doc（2026-12-27，Asia/Shanghai）

分支 `docs/remove-superseded-local-ai-decoupling-doc`，基线 `origin/develop` `5cafaa0ad`。仅文档清理；未改产品代码、locale、`ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 原因

旧 PR `#2725`（`299d0f8b5`，`docs/archive-local-ai-model-evolution-decoupling`）误合入。其内容已完整并入 `#2731` 的 `focus-tiger/docs/LONG_TERM_DECOUPLING_ARCHITECTURE_RULES.md`（六大核心解耦边界第 1 项：Local AI 模型与推理层）。保留旧文件会造成两份解耦说明并存。

## 删除

- `focus-tiger/docs/LOCAL_AI_MODEL_EVOLUTION_AND_DECOUPLING.md`
- `focus-tiger/docs/issue-entries/docs-archive-local-ai-model-evolution-decoupling.md`

## 引用核对

删除前在本 worktree 检索 `LOCAL_AI_MODEL_EVOLUTION_AND_DECOUPLING` 与 `docs-archive-local-ai-model-evolution-decoupling`：只有这两份待删文件自身提到该路径，没有其它文档、索引或测试引用。`LONG_TERM_DECOUPLING_ARCHITECTURE_RULES.md` 保留不动。

## 状态

待 CI 与人工确认；未标已验。
