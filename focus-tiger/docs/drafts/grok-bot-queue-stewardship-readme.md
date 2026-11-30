# Grok Bot · 队列巡检双 Bot 草稿（PO 一页纸配套）

草案 · 2026-11-30 · **PO 已点头采纳「双 Bot + PO 一页纸」**  
性质：**运营草稿**（不进 `docs:check` 热点）；提示词 SSOT 以本目录下两份 `*-prompt.md` 为准。  
仓库：`IhiroArmstrong/Ihiro-PetGarden001`

> **大白话**：Grok Bot 不当写代码的助手，只当「每天早上帮你看队列有没有扯皮」的巡检员，和「合并后帮你起草改术语表」的文员。你每天早上只在 Grok 里看 Bot A 简报，不必再扫整份术语表页眉。改账本仍由 Cursor **治理会话**开独立 docs PR。

## 送达方式（已定）

| 渠道 | 采用 |
| --- | --- |
| Grok Bot 应用内对话 / 定时 routine | **是**（唯一渠道） |
| 邮件 / Slack / 其他推送 | **否** |

Bot A：工作日定时 routine（建议早 9:00，时区自定）→ 输出写在**该 Bot 对话线程**里；PO 固定打开「队列巡检」Bot 阅读。

## 分工（硬）

| 角色 | 工具 | 做什么 | 禁止 |
| --- | --- | --- | --- |
| **Bot A · 队列巡检** | Grok Bot | 只读早报：P1 盯项、OPEN PR、文档漂移疑似、今日一个产品决定 | 改 `src/`、push、改 GLOSSARY/SCHEDULING、替 PO 排 P1/P2 |
| **Bot B · 治理文员** | Grok Bot | 按需：治理 docs PR 草稿、漂移修复清单、治理会话开工口令 | 同上；不代替 `npm run queue:check` 绿闸 |
| **PO 一页纸** | 人眼 + 早报 | 每天只看 Bot A 输出 + 下表四源之一 | 把 GLOSSARY 页眉当每日入口 |
| **实现** | Cursor Agent | feature/fix PR、`task-preflight.sh Tn` | 功能旁支改队列热点 |
| **治理** | Cursor 治理会话 | 独立 `docs/*` PR 改热点 | 与实现混在同一 Chat |

## PO 每日入口（四源 · 勿混）

| 问题 | 只看 |
| --- | --- |
| 代码 / PR 做到哪了？ | [`docs/STATUS.md`](../../../docs/STATUS.md)（`gen-task-status.py`）+ GitHub OPEN PR |
| 先做什么、槽位？ | [`SCHEDULING_GLOSSARY.md`](../SCHEDULING_GLOSSARY.md) §1 的 **P1 / P2** 行 |
| 这一刀能不能开工？ | Cursor：`scripts/task-preflight.sh <Tn>`（[`WORKFLOW.md`](../../../WORKFLOW.md) · [`AGENTS.md`](../../../AGENTS.md)） |
| 单任务语义 / 改号别名？ | 对应 Brief + 任务 SSOT（例：[`INNER_MIRROR.md`](../INNER_MIRROR.md) · T109） |

真理顺序（Bot A 须遵守）：**develop 合并记录 → OPEN PR 实质 commit → STATUS.md → SCHEDULING §1 → GLOSSARY 全文**（[`WORKFLOW.md`](../../../WORKFLOW.md) 任务开工预检）。

热点只读 / 治理 PR 规则：[`queue-governance-readme.md`](../queue-governance-readme.md)。

## 文件清单

| 文件 | 用途 |
| --- | --- |
| [`grok-bot-a-queue-patrol-prompt.md`](./grok-bot-a-queue-patrol-prompt.md) | 复制进 Grok Bot A「职位说明 + 记忆」 |
| [`grok-bot-b-governance-clerk-prompt.md`](./grok-bot-b-governance-clerk-prompt.md) | 复制进 Grok Bot B（合并 develop 后或每周五按需） |
| 本 readme | PO 与 Agent 约定、送达方式 |

## Cursor 会话物理分离（建议）

- **实现 Chat**：标题含 `实现`；口令带 `Tn`；开工前预检 PR。  
- **治理 Chat**：标题含 `治理`；只开 docs PR；合并 Bot B 草稿。  

会话变长：Cursor 口令「生成交接」→ 摘要可贴回 Bot A 线程作记忆（可选）。

## 落地阶段

| 周 | 动作 |
| --- | --- |
| 1 | 仅 Bot A 定时早报；PO 养成「只看 Grok、不扫页眉」 |
| 2 | develop 合批后触发 Bot B → 一次 Cursor 治理 PR |
| 3+ | 早报固定含 OPEN PR checks 红；PO 合并前只处理红灯 |

## 修订记录

| 日期 | 变更 |
| --- | --- |
| 2026-11-30 | 初稿：双 Bot 提示词 + 送达仅 Grok；PO 点头 commit |