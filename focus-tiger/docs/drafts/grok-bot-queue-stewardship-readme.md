# Grok Bot · 五角色一页纸（PO 配套）

草案 · 2026-12-01 · **PO 拍板：总管只留 Grok 协调员；不再开 Cursor 本机总管 Chat**  
性质：**运营草稿**（不进 `docs:check` 热点）；提示词以本目录 `*-prompt.md` + [`COORDINATOR_HANDBOOK.md`](../COORDINATOR_HANDBOOK.md) 为准。  
仓库：`IhiroArmstrong/Ihiro-PetGarden001`

> **大白话**：五个 Grok Bot 都只读。写代码、改账本文件只在 Cursor 的实现窗口和治理窗口。你每天最多做一个产品决定。

## 送达方式（已定）

| 渠道 | 采用 |
| --- | --- |
| Grok Bot 应用内对话 | **是**（唯一渠道） |
| 日程 / 监听 / Bot 互唤 / 邮件 / Slack | **否**（暂不启用） |

「早 9:00 / 每天入账」是 **PO 打开 Bot 的习惯**，不是定时任务，不要读成自动化。

## 分工（硬）

| 角色 | 工具 | 做什么 | 禁止 |
| --- | --- | --- | --- |
| **协调员 · 总管** | Grok Bot | 预检、拆单、给出 Cursor 开工口令（须带「先别合」）、跟 CI | 写仓库、合并、同时派两个写代码工人、新开 Cursor 总管 Chat |
| **队列巡检** | Grok Bot | 早报四块；STATUS 已合账本未验写「已进版本待验」 | 改优先级、把已进版本说成完成 |
| **账本盯盘** | Grok Bot | 原话入账草稿、点测清单、超 7 天未验 | 改 ISSUE_LEDGER 已有行、说「已修好」 |
| **PR 范围核对** | Grok Bot | 「核 #号」；先判 功能/fix｜治理 docs｜process | 在 GitHub 留言、改 PR |
| **治理草稿** | Grok Bot | 周五或合批后出术语表草稿 | 代替 `npm run queue:check` |
| **实现** | Cursor | feature/fix；口令带「先别合」 | 功能旁支改队列热点 |
| **治理** | Cursor | 独立 `docs/*`；入账片每天最多一个 PR、攒着合 | 与实现混在同一 Chat |

## 对照板（工作流程根因）

对照板 canvas 不进仓。仓内备忘：

| 流程步 | 仓内事实 |
| --- | --- |
| 一张单只做一件事、顺手发现只许登记 | **条文已有**（[`PRINCIPLES.md`](../PRINCIPLES.md) 一次一任务；会话多任务规则）。**缺强制检查**（无 CI 闸） |
| 已进版本 ≠ 你点过 | [`WORKFLOW.md`](../../../WORKFLOW.md) 先红后绿 + 发布门闩；完成只认账本已验 |

## PO 每日入口（勿混）

| 问题 | 只看 |
| --- | --- |
| 今天只做什么决定？ | 巡检员第 4 块 |
| 代码 / PR 做到哪了？ | [`docs/STATUS.md`](../../../docs/STATUS.md) + GitHub OPEN PR |
| 你的原话点过没有？ | 账本盯盘员 + [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) |
| 这一刀能不能开工？ | 协调员预检；Cursor 跑 `scripts/task-preflight.sh <Tn>` |

真理顺序： **develop 合并记录 → OPEN PR 实质 commit → STATUS.md → 账本已验 → SCHEDULING §1 → GLOSSARY 全文**。

## 文件清单

| 文件 | 用途 |
| --- | --- |
| [`COORDINATOR_HANDBOOK.md`](../COORDINATOR_HANDBOOK.md) | Grok 协调员开场词 |
| [`grok-bot-a-queue-patrol-prompt.md`](./grok-bot-a-queue-patrol-prompt.md) | 队列巡检 |
| [`grok-bot-b-governance-clerk-prompt.md`](./grok-bot-b-governance-clerk-prompt.md) | 治理草稿员 |
| [`grok-bot-c-pr-scope-checker-prompt.md`](./grok-bot-c-pr-scope-checker-prompt.md) | PR 范围核对员 |
| [`grok-bot-d-ledger-watcher-prompt.md`](./grok-bot-d-ledger-watcher-prompt.md) | 账本盯盘员 |
| 本 readme | PO 约定 |

## Cursor 窗口（最多两个写会话）

- **实现 Chat**：标题含 `实现`；口令带 `Tn` 与 **先别合，等核对员和我点头**。  
- **治理 Chat**：标题含 `治理`；只开 docs PR。入账每天最多一个 `issue-entries` PR。  

**不要**第三条「本机总管」Chat。

## 落地阶段

| 周 | 动作 |
| --- | --- |
| 到 12/8 | 每个要合的功能/fix PR 先「核 #号」；开工口令带先别合 |
| 日常 | PO 早上打开巡检员；有截图打开账本盯盘员 |

## 修订记录

| 日期 | 变更 |
| --- | --- |
| 2026-12-01 | 五 Bot；总管只留 Grok 协调员；早报是习惯不是定时；入账每天最多一 PR；核对员分类型 |
| 2026-11-30 | 初稿：双 Bot 提示词 + 送达仅 Grok；PO 点头 commit |
