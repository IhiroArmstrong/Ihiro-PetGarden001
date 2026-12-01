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

## PO 日常办理（流程 SSOT）

与五 Bot 分工配套；**协调员、巡检、账本、核对、治理草稿**按上表角色理解。条文细节仍以 [`WORKFLOW.md`](../../../WORKFLOW.md) 为准（例：合并后固定验收树 `npm run sync:qa-develop`，见 `qa-develop-worktree`）。

### 1. 早上（手动触发，不是定时）

对**队列巡检**说「出早报」。你只处理早报**第 4 块**给出的那一个产品决定。

### 2. 有新问题时（每天集中一次）

1. 把截图和原话贴给**账本盯盘员**，说「入账」。
2. 将草稿复制到 Cursor **治理 Chat**，写进 `issue-entries/` 的新片；**不改**账本已有行。
3. 这类入账 PR **每天最多一个**；攒着批量合。**PR 范围核对员**对「只改 `issue-entries/`」的 PR 直接给通过。

### 3. 派活

1. 对**协调员 · 总管**说「预检 T××」→ 它给任务说明 → 你回「开」。
2. 它给出 Cursor **开工口令**；你贴进**新的** Cursor **实现 Chat**。口令里**必须**有两句：先预检，已有未合改动就接手；**「先别合，等核对员和我点头」**。
3. **一次只派一个**写代码工人。预检证明两张单、文件不重叠才可破例。
4. **枢纽路径**（设置嵌页、宽屏菜单、玻璃卡、音符面板、菜单行）同一时间只能有一个 OPEN PR（N18；见 hub 规则）。

### 4. 出 PR、合并之前

协调员报 CI 绿后，你对**PR 范围核对员**说「核 #号」（**一次一个**）。

结论三选一：

| 结论 | 你做 |
| --- | --- |
| 可以报待你合 | 你在 GitHub 手合 |
| 先别合 | 把结论贴回实现 Chat 改 |
| 需要拍板 | 你当场定 |

### 5. 合并后

1. 先把固定验收树同步到最新：`cd focus-tiger && npm run sync:qa-develop`（实现 Chat 或本机跑）；否则你点的不是刚合的版本。
2. 对**账本盯盘员**说「#号已进版本」→ 它把对应原话改成「待你点」并出点测清单。
3. 你点完后亲口说「这条点过了」，才标**已验**（先红后绿；完成只认账本已验）。

### 6. 每周一次

1. **治理草稿员**出草稿 → 进 Cursor 治理 Chat → 独立 `docs/*` 旁支 → 先跑 `npm run queue:check` → 再请你合。
2. 同一天让**账本盯盘员**列两类行：已进版本超过 7 天仍未验的；挡首包仍未点的。

### 到 12/8 的特别要求

每天收工前问**账本盯盘员**一次「挡首包还有几条没点」——这是**首包能不能发的唯一硬指标**。

## 落地阶段

| 周 | 动作 |
| --- | --- |
| 到 12/8 | 每个要合的功能/fix PR 先「核 #号」；开工口令带先别合 |
| 日常 | PO 早上打开巡检员；有截图打开账本盯盘员 |

## 修订记录

| 日期 | 变更 |
| --- | --- |
| 2026-12-01 | 增「PO 日常办理」流程 SSOT（早报 / 入账 / 派活 / 核 PR / 合并后点测 / 每周治理；12/8 挡首包收工问句） |
| 2026-12-01 | 五 Bot；总管只留 Grok 协调员；早报是习惯不是定时；入账每天最多一 PR；核对员分类型 |
| 2026-11-30 | 初稿：双 Bot 提示词 + 送达仅 Grok；PO 点头 commit |
