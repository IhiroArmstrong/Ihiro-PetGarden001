---
ledger: 归档《长期防耦合架构守则（一页版）》
kind: progress
status: 待推送开 PR
updated: 2026-12-27
---

# docs/archive-long-term-decoupling-architecture-rules

状态：**待推送开 PR**（未标已验）。分支 `docs/archive-long-term-decoupling-architecture-rules`，基线 `origin/develop` `11391cbb5`。仅文档归档；未改产品代码、locale、`ISSUE_LEDGER.md`。

## 改动
- 按 Armstrong 2026-12-26 拍板，将之前的 Local AI 解耦文档与其余 5 大系统部件合并为一页《Samatia 长期防耦合架构守则（一页版）》。源文件 `/workspace/long-term-decoupling-architecture-rules-2026-12-26.md` 归档为 `focus-tiger/docs/LONG_TERM_DECOUPLING_ARCHITECTURE_RULES.md`，即文档自身建议的入仓路径。
- 脱敏检查：无密钥 / token / 私钥，无 `/Users/...` 个人 Mac 绝对路径。归档副本与源文件逐字节一致，未做替换；源文件未改。
- 新增本过程记录片。

## 内容摘要
- 六大核心解耦边界：Local AI 模型与推理层（L0 / L1 / L2）、桌面原生能力层、语音引擎层（STT / TTS）、支付渠道 vs 权益判定层、本地存储与同步层、内容与媒体及角色/场景资产层。
- 定位为长期边界约束：首包前不为此开紧急重构任务，新功能开发与 PR 审查对照本守则守住边界。
- PR 评审快速自检 3 问：换底层是否要改上层业务；安全与人设底线是否独立于底层；有没有悄悄新增硬编码。

## 验证
- `npm run docs:check`、`npm run rules:doc-check`、`npm run queue:check`、`npm run copyright:header-check`
- `npm run bundle:pack -- --base origin/develop`

## 状态
待 CI 与人工确认；未标已验。
