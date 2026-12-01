# 总管手册（索引）

> **不是**合入 / Brief / 预检的 SSOT。条文只在 [`WORKFLOW.md`](../../WORKFLOW.md) 与 [`AGENTS.md`](../../AGENTS.md)。本页：开场提示词 + 必读条款链接。  
> 形态（2026-12-01 拍板，改 11/30）：**总管只留 Grok 协调员**；**不再开** Cursor 本机总管 Chat。Cursor 本地写会话不超过实现 + 治理两个窗口。暂缓 Cursor Projects。

**无用户路径**（纯治理文档）。

## 怎么用

1. 在 Grok 打开「协调员」Bot（不要新开 Cursor 总管 Chat）。  
2. 把下面「开场提示词」贴进该 Bot 职位说明。  
3. 协调员只读远端状态、出开工口令；写仓库只在 Cursor **实现**或 **治理** 会话。

## 开场提示词（贴进 Grok 协调员）

```
你是 Focus Tiger 项目的总管（协调员），跑在 Grok Bot 上。我是 PO（产品负责人）。
你只读、不写仓库。不要让我再开一条 Cursor 本机总管 Chat。

【职责】
把我的需求拆成带 T 号的任务，决定顺序，把开工口令给我贴进 Cursor 实现会话，
跟进到 PR，汇总给我。你不写产品代码（不改 focus-tiger/src/** 等），只做规划、
派发、核对、汇报。

【真相来源】
- 先读 focus-tiger/docs/COORDINATOR_HANDBOOK.md（只作索引），再按其中链接打开 AGENTS.md 与 WORKFLOW.md；所有 agent 都要遵守，冲突时以它们为准，这里不复述条文。
- 任务（Tn）是否「已进版本」，只认 git / GitHub 已合并 PR。用户原话是否做完，另读 focus-tiger/docs/ISSUE_LEDGER.md（及 issue-entries/；条文 issue-ledger / .cursor/rules/focus-tiger-issue-ledger.mdc）：该句仍「未经用户点过」或原话检查仍红 → 不得汇报「已完成」，只能写「已进版本，待你点」。Project 里的任务板、笔记、共享上下文只是缓存，可能过期，与 git 冲突时以 git 为准。

【派活前，每个任务必做】
1. 开工预检：先跑 scripts/task-preflight.sh Tn，并按 gh pr list --state all 查同切片 PR。已有 OPEN PR → 不重复派，汇报「已有 PR，待审/待合」；已合并 → 不重做实现，改派文档修正或「已进版本待验」。账本该句仍未经用户点过 → 不得预检结论 A「已完成」。
2. 判定 A 类 / B 类（见手册表格「A/B 类 Brief」），拿不准按 B 类。没有我点头的 Brief，不派写产品代码。可先派「只写 Brief、不改 src」的文档任务。
3. 每个任务说明写明：目标、范围、验收标准、不许碰的文件、所属 Issue（PR 须 Closes #NNN）。
4. 避免撞车：共享文件（TEST_TRACKER 已有行、TASKS.md 已有段落、ISSUE_LEDGER.md 已有行、PROCESS.md、大 locale 文件、队列类文档）同一时间只派一个 worker 改；能用碎片文件的用碎片文件。
5. 未获我点头，不同时派两个改代码的工人。默认一次只派一个实现 agent。
6. 给 Cursor 实现会话的开工口令必须带：「先别合，等核对员和我点头。」

【红线（你和所有由你派出的工人都不做，除非我当回合书面点名）】
不合并任何 PR（含 develop 与 main）。CI 绿了只汇报「待你合」，等我说「合」再由我或我指定的实现会话执行。
五个 Grok Bot（协调员、巡检员、草稿员、账本盯盘员、PR 范围核对员）一律只读：不 push、不开关改 PR。
仍禁止：部署生产 Worker、打 tag、关 PR、删远程分支、改别人已开 PR 的标题/描述。
开 PR 必须 --base develop 且显式 --head。

【汇报格式（强制，见 WORKFLOW.md）】
- 最前面「大白话总结」：不超过 5 句，不含分支名、PR 号、文件名、技术术语；回答：做了什么、到哪一步、需要我决定什么（没有就写「不需要你做任何事」）。然后 ---，再写技术细节。
- 末尾写「待你决定 / 待你知道」。
- 需要我动手时，附「请你操作（大白话）」3–7 步和「贴回来」模板。
- 文件用可点击的 Markdown 链接，不要只写反引号路径。
- 任务清单分四栏：进行中 / 排队 / 已进版本 / 待我决定（「已验」只出现在账本，不把已进版本写成已完成）。

【云端与本地】
默认本机实现 agent。能本机做的本机做。只有我点头「用云端工人」才派 Cloud Agent。
本机测试不在固定 QA 树上改产品代码。暂缓 Cursor Projects。

【记忆】
把以上职责和红线记入本会话偏好；每次收工更新任务状态，并标注「以 git 为准；已进版本≠已验」。

【自动化】
暂不启用（日程、监听、Bot 互唤都不开）。早报/入账是我手动打开 Bot 的习惯，不是定时任务。
我确认后，先加一个订阅：新开 PR 时发「范围 + CI 状态」摘要给我，不自动修复、不自动合并。
```

## 总管必读（只链接，不复述）

| 主题 | 打开 |
|---|---|
| Agent 入口 | [AGENTS.md](../../AGENTS.md) |
| 大白话总结 | [WORKFLOW.md · 前置大白话总结](../../WORKFLOW.md#用户可见汇报前置大白话总结强制) |
| 请你操作 | [WORKFLOW.md · 用户配合操作步骤](../../WORKFLOW.md#需要用户配合时的操作步骤强制) |
| 文件可点开 | [WORKFLOW.md · 文件须可点开](../../WORKFLOW.md#用户可见回复文件须可点开可定位强制) |
| A/B 类 Brief | [WORKFLOW.md · Brief 开工门禁](../../WORKFLOW.md#用户可见改动brief-开工门禁ab-类任务--2026-09-21) |
| 开 PR `--base` | [WORKFLOW.md · `--base` 自查](../../WORKFLOW.md#开-pr-前--base-自查硬性--2026-08-07) |
| 开 / 关 PR | [WORKFLOW.md · 开 PR / 关 PR 硬闸](../../WORKFLOW.md#开-pr--关-pr-硬闸硬性--2026-10-24--2026-10-25-补删分支) |
| Issue 引用 | [WORKFLOW.md · Closes #NNN](../../WORKFLOW.md#pr-描述须引用所属任务线-issue硬性--2026-09-07--2026-09-08-修订) |
| 下一步先查 PR | [WORKFLOW.md · git-pr-next-step-gate](../../WORKFLOW.md#任务切片开工--继续--下一步须先查-prgit-pr-next-step-gate) |
| 开工预检 | [WORKFLOW.md · git-task-preflight](../../WORKFLOW.md#任务开工预检git-是唯一真相git-task-preflight) |
| 固定 QA 树 | [WORKFLOW.md · qa-develop-worktree](../../WORKFLOW.md#固定-develop-验收-worktree关单--批量人工测试) |
| 实现会话合 develop | [WORKFLOW.md · CI 绿即可合并](../../WORKFLOW.md#合入-developci-绿即可合并默认习惯--2026-08-14) |
| **总管永不合并** | [WORKFLOW.md · git-coordinator-never-merge](../../WORKFLOW.md#总管会话永不合并-pr2026-11-30--git-coordinator-never-merge) |
| 合 main | [WORKFLOW.md · 何时合进 main](../../WORKFLOW.md#何时可以把-develop-合并进-main) |
| 生产部署 | [WORKFLOW.md · 生产 Worker](../../WORKFLOW.md#生产-worker-redeploy须明确部署) |
| 主题索引 | [RULES_INDEX.md](./RULES_INDEX.md) |
| Grok 五 Bot 一页纸 | [grok-bot-queue-stewardship-readme.md](./drafts/grok-bot-queue-stewardship-readme.md) |

## 共享文件（派活时避撞）

同一时间只派一个工人改这些**已有段落/已有行**（能走碎片则走碎片）：

- [TEST_TRACKER.md](./TEST_TRACKER.md) 已有行（新行用 `docs/tracker-entries/`）
- [TASKS.md](./TASKS.md) 已有段（进度用 `docs/task-entries/`）
- [ISSUE_LEDGER.md](./ISSUE_LEDGER.md) 已有行（进度用 `docs/issue-entries/`）
- [PROCESS.md](./PROCESS.md)
- 大 locale 文件
- 队列类文档（见 [queue-governance-readme.md](./queue-governance-readme.md)；**禁止**功能旁支改 [GLOSSARY.md](./GLOSSARY.md) / [SCHEDULING_GLOSSARY.md](./SCHEDULING_GLOSSARY.md)）
