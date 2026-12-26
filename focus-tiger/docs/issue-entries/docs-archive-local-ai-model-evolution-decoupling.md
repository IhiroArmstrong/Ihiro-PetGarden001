---
ledger: 归档 Local AI 模型演进与三层解耦架构预留说明
kind: progress
status: 待推送开 PR
updated: 2026-12-26
---

# docs/archive-local-ai-model-evolution-decoupling

状态：**待推送开 PR**（未标已验）。分支 `docs/archive-local-ai-model-evolution-decoupling`，基线 `origin/develop` `f806b39dc`。仅文档归档；未改产品代码、locale、`ISSUE_LEDGER.md`。

## 改动
- 按资料留存原则，将 `/workspace/local-ai-model-evolution-and-decoupling-2026-12-26.md`（Local AI 模型演进与三层解耦架构预留说明，Armstrong He 2026-12-26 拍板）归档为 `focus-tiger/docs/LOCAL_AI_MODEL_EVOLUTION_AND_DECOUPLING.md`，即文档自身建议的入仓路径。
- 脱敏检查：无密钥 / token / 私钥，无 `/Users/...` 个人 Mac 绝对路径。归档副本与源文件逐字节一致，未做替换；源文件未改。
- 新增本过程记录片。

## 内容摘要
- 首包继续使用默认本地小模型 `Gemma-4-E4B-it-UD-Q4_K_XL`（约 4.22 GB）；未来面向可运行约 120B 本地模型的 AI 电脑，支持平滑升级且无需重装。
- 硬性纪律：保持 L0 / L1 / L2 三层隔离；禁止绕过 L2 人设与 T124 安全/危机护栏；上层业务与 UI 不再新增模型名、`.gguf` 文件名或固定体积硬编码。
- 现状：`f806b39dc` 上隔离整体干净，首包前无需紧急任务；3 处静态写法留作 R1.x 改为动态读取。
- 演进路径 A：硬件自动分档 + 远端签名白名单 + Electron 自动更新；路径 B：`LocalModelProvider` 接口 + 仅环回地址接管本机已有本地 AI 服务，并保留一键回退。

## 验证
- `npm run docs:check`、`npm run rules:doc-check`、`npm run queue:check`、`npm run copyright:header-check`
- `npm run bundle:pack -- --base origin/develop`

## 状态
待 CI 与人工确认；未标已验。
