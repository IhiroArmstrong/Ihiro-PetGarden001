# RULES_INDEX.md — 规则主题权威索引（Single Source of Truth）

创建日期：2026-07-23  
目的：每个**规则主题**只指定**一份**权威文档；其它文档只能一句话引用并链接，禁止平行完整表述。  
冲突解法：**以本索引指定的 SSOT 为准**，**不以**「最后修改时间更晚的文档」为准。  
文末「修订记录」为**历史留痕**，**不要以其中任意一条作为当前生效依据**——当前条款只认各主题 SSOT 源文件。

检测命令（进 `docs:check` / CI）：

```bash
cd focus-tiger && npm run rules:doc-check
# 刷新下方机器块：
cd focus-tiger && npm run rules:doc-sync
```

真源 registry：`focus-tiger/scripts/rules-authority-registry.js`。

---

## 原则

1. **一主题一权威**：新增或修改流程/门禁规则时，先查本表，只改对应 SSOT。  
2. **引用不复述**：非 SSOT 需要提到同一规则时，写「见 `…` §…」+ 链接即可，不要再抄一遍条款。  
3. **门禁 vs 叙事（有意分层，仍只有一处「规范性条款」）**：  
   - **强制门禁条文**（Agent alwaysApply 须遵守的 checklist / 禁止项）→ 多为 `.cursor/rules/focus-tiger-regression-lock.mdc`  
   - **为什么 / 怎么做** 的展开 → `DEV_WORKFLOW_QUALITY.md`  
   - 叙事文档可以解释，但**不得**写出与门禁矛盾的完整平行条款；检测脚本会抓「矛盾短语」与「指纹级复述」。  
4. **产品语义权威**（情绪 / 架构 / 原则等）仍见表外「产品与设计权威」；本文件聚焦**工作流 / Git / 回归锁 / 文档契约**类易冲突规则。

---

## 规则主题 → 权威来源

<!-- rules-authority-index:begin -->

> **机器块 · 勿手改**。真源：`scripts/rules-authority-registry.js`。刷新：`npm run rules:doc-sync`。

| 原则 | 每个规则主题只有一份权威来源；其它文档只引用不复述；冲突以 SSOT 为准，不以 mtime 为准。 |
| 检测 | `npm run docs:check`（含本检查） |

| topicId | 主题 | 权威文档 (SSOT) | 权威章节 |
|---|---|---|---|
| `git-branch-model` | 分支模型（main / develop / feature / fix / hotfix） | `WORKFLOW.md` | 分支模型 |
| `git-merge-main` | 合并 develop → main 的门禁与谁点合并 | `WORKFLOW.md` | 何时可以把 `develop` 合并进 `main`？ |
| `git-semver-release` | 语义化版本与稳定发布点（tag，非 release 分支） | `WORKFLOW.md` | 语义化版本与稳定发布点 |
| `git-task-snapshot` | 任务级保护：何时不必打快照、何时加码（≠ 稳定 tag / infra 摘要） | `WORKFLOW.md` | 任务级保护：何时不必打快照、何时加码 |
| `git-agent-commit` | Agent 自动 commit / 汇报 / Git 同步分级汇总 / push 与禁自动合 main | `.cursor/rules/focus-tiger-regression-lock.mdc` | Commit 汇报与分支门禁 |
| `git-cross-session` | 跨会话指令冲突处理（开 PR / 合并 / push 前） | `WORKFLOW.md` | 跨会话指令冲突处理 |
| `git-pr-next-step-gate` | 任务切片开工/继续/下一步须先查有没有 PR（不论是否已合） | `WORKFLOW.md` | 任务切片：开工 / 继续 / 下一步须先查 PR |
| `git-task-preflight` | 任务开工预检：git 是唯一真相（脚本 + 同一轮修文档 + CI） | `WORKFLOW.md` | 任务开工预检：git 是唯一真相 |
| `git-parallel-worktree` | 并行 Cursor 会话须用 git worktree 隔离写操作 | `WORKFLOW.md` | 并行 Cursor 会话：必须用 git worktree 隔离写操作 |
| `git-worktree-hygiene` | 闲置 worktree 只读盘点 + 口令拆除（不可逆） | `WORKFLOW.md` | 并行 Cursor 会话：必须用 git worktree 隔离写操作 |
| `git-worktree-occupancy` | 工作树占用检测与 `.ft-session-lock`（一树一线） | `WORKFLOW.md` | 工作树占用检测与 `.ft-session-lock` |
| `git-hub-pr-smoke-discipline` | 并行枢纽 PR 与冒烟纪律（硬闸 · N18） | `WORKFLOW.md` | 并行枢纽 PR 与冒烟纪律（硬闸 · N18） |
| `git-feature-merge-preview` | feature/fix 合入 develop：研发自检 + 主干同步（非人工关单） | `WORKFLOW.md` | feature/fix 合入 develop：研发自检 + 主干同步 |
| `git-develop-small-pr-run-merge` | 合入 develop：CI 绿即可合并（人工测试非合入门闩） | `WORKFLOW.md` | 合入 develop：CI 绿即可合并 |
| `git-coordinator-never-merge` | Grok 总管 / 协调员会话永不合并 PR（含 develop） | `WORKFLOW.md` | 总管会话：永不合并 PR |
| `prod-worker-deploy` | 生产 Worker Redeploy 须明确「部署」口令 | `WORKFLOW.md` | 生产 Worker Redeploy |
| `git-pr-base-develop` | 开 PR 须确认 `--base`（默认 develop；禁默认打 main） | `WORKFLOW.md` | 开 PR 前 · `--base` 自查 |
| `git-pr-checks-after-create` | 开 PR 后同一回合 `gh pr checks` 验收 develop Required 三项 | `WORKFLOW.md` | 开 PR 后 · Required checks 验收 |
| `git-pr-task-line-ref` | PR 描述须引用所属任务线 Issue（统一 Closes #NNN；仓库 auto-close 已关；Linked pull requests 列） | `WORKFLOW.md` | PR 描述须引用所属任务线 Issue |
| `git-branch-health` | 分支健康度（即时纪律 + 双周普查；非 CI 硬拦） | `focus-tiger/docs/PROCESS.md` | 分支健康度 |
| `regression-gate` | 交互修复完工门禁（主路径+回流、静默失败、冒烟、N14/N15…） | `.cursor/rules/focus-tiger-regression-lock.mdc` | 交互修复完工门禁 |
| `bug-close-s7` | Bug close（§7）五证 checklist | `.cursor/rules/focus-tiger-regression-lock.mdc` | AI 修复验收规范（Bug close · §7 · 强制） |
| `doc-code-contract` | 文档-代码结构性对齐（docs:check） | `focus-tiger/docs/DOC_CODE_CONTRACT.md` | DOC_CODE_CONTRACT.md |
| `rules-authority` | 规则主题权威索引（本机制） | `focus-tiger/docs/RULES_INDEX.md` | 规则主题 → 权威来源 |
| `browser-energy` | 预览浏览器与能耗（默认 Safari；硬禁 IDE Browser MCP；临时解禁有连续时长上限；进程收尾 / Cloud 独立会话提醒；用户侧 cd 路径口径） | `.cursor/rules/focus-tiger-browser-energy.mdc` | Focus Tiger · 预览浏览器与能耗 |
| `qa-develop-tip` | 人工验收只认 origin/develop tip | `focus-tiger/docs/TEST_TRACKER.md` | 人工验收唯一基线 |
| `qa-pass-coverage-split` | 标「已通过」须写清 e2e/人工各覆盖哪些场景 | `focus-tiger/docs/TEST_TRACKER.md` | 标「已通过」门禁 |
| `qa-batch-human-test` | 口令「批量人工测试」：按模块列出全部待人工测试项 | `focus-tiger/docs/TEST_TRACKER.md` | 批量人工测试 |
| `qa-develop-worktree` | 固定 develop 验收 worktree（关单 / 批量人工测试 · 5173 常驻） | `WORKFLOW.md` | 固定 develop 验收 worktree |
| `branch-freshness` | Agent 邀测 / 声称 develop 行为 / 判断实现状态前须 check:branch-freshness | `.cursor/rules/focus-tiger-regression-lock.mdc` | 分支新鲜度（强制 · 任何「代码现状」判断之前） |
| `release-blocker-ledger` | 缺陷分级 / open-blockers / 发布候选清算 | `focus-tiger/docs/TEST_TRACKER.md` | 缺陷分级与处理承诺 |
| `z-index-registry` | 产品 z-index 层叠登记 | `focus-tiger/docs/Z_INDEX.md` | Z_INDEX.md — 产品层叠登记 |
| `protected-paths` | 受保护路径（付款/解锁/请茶）与付款可点击契约 | `.cursor/rules/00-protected-paths.mdc` | 受保护路径（Protected Paths） |
| `agent-token-cost` | Agent Token Cost（禁子 Agent / 禁轮询长 CI / 禁擅自全量 e2e） | `.cursor/rules/focus-tiger-agent-token-cost.mdc` | Focus Tiger · Agent Token Cost（控 Fast Request） |
| `agent-tool-budget` | 工具调用预算分档（qa/impl/large + 口令「开工」「继续」「大任务」；hook 可执行） | `.cursor/rules/focus-tiger-agent-token-cost.mdc` | 工具调用预算分档（agent-tool-budget · 可执行） |
| `e2e-local-budget` | 本地 e2e 硬顶（≤1 spec/次；全量/visibility/多文件禁本地；RUN_E2E_LOCAL 逃生口） | `.cursor/rules/testing-strategy.mdc` | 本地 e2e 硬顶（e2e-local-budget · 可执行） |
| `risk-mitigation-playbook` | 中高风险任务落地降险 Playbook | `focus-tiger/docs/RISK_MITIGATION_PLAYBOOK.md` | 触发条件 |
| `interaction-feedback` | 点击接收反馈 vs 结果反馈 vs 已知静默白名单 | `focus-tiger/docs/INTERACTION_FEEDBACK_PRINCIPLES.md` | 核心原则 |
| `recommend-most-reasonable` | 列多个方案时须同时给出「我认为最合理的」一项 | `.cursor/rules/focus-tiger-recommend-most-reasonable.mdc` | Focus Tiger · 给选项时必须给「最合理项」 |
| `plain-language-summary` | 用户可见汇报前置大白话总结（≤5 句、无技术术语） | `WORKFLOW.md` | 用户可见汇报：前置大白话总结（强制） |
| `scheduling-glossary` | 排期与队列汇报统一用语（P1/P2/未排期；禁止同义换写） | `focus-tiger/docs/SCHEDULING_GLOSSARY.md` | SCHEDULING_GLOSSARY.md — 排期与汇报统一用语 |
| `communication-glossary` | 会话任务术语表与沟通统一（T 代号、状态词、汇报结构） | `focus-tiger/docs/GLOSSARY.md` | GLOSSARY.md — 会话任务术语表 |
| `queue-governance` | 队列文档治理（防 GLOSSARY / SCHEDULING / CONFIDE 热点冲突） | `focus-tiger/docs/queue-governance-readme.md` | 队列文档治理（防 PR 冲突） |
| `session-handoff` | 会话交接（口令「生成交接」：结构化摘要给下一会话） | `.cursor/rules/focus-tiger-session-handoff.mdc` | Focus Tiger · 会话交接（Session Handoff） |
| `issue-ledger` | 问题账本：总表只加稳定摘要，进度写 issue-entries（并行 PR 不改同一行） | `.cursor/rules/focus-tiger-issue-ledger.mdc` | Focus Tiger · Issue Ledger（问题闭环追踪 · 按需层） |
| `brief-before-user-visible` | B 类用户可见改动开工前必须先锁定 Brief（「立刻开工」不能跳过；有疑问默认 B 类） | `WORKFLOW.md` | 用户可见改动：Brief 开工门禁（A/B 类任务 · 2026-09-21） |
| `ci-failure-triage` | CI/Smoke 失败排查前置检查（先取日志、后探索；探索最多 5 轮） | `.cursor/rules/focus-tiger-ci-failure-triage.mdc` | Focus Tiger · CI/Smoke 失败排查前置检查（ci-failure-triage · 按需层） |
| `pr-smoke-failure-classes` | PR smoke 失败归类与菜单走完门闩（必跑子集 / nightly；走完不进 Required） | `focus-tiger/docs/PR_SMOKE_FAILURE_CLASSES.md` | PR_SMOKE_FAILURE_CLASSES.md — PR smoke 失败归类与菜单走完门闩 |
| `ui-bug-triage` | UI/交互回归排查前置检查（先取锚点、后探索；探索最多 5 轮） | `.cursor/rules/focus-tiger-ui-bug-triage.mdc` | Focus Tiger · UI/交互回归排查前置检查（ui-bug-triage · 按需层） |
| `layered-bug-diagnostics` | 多层系统集成 bug 排查（诊断先于猜测性修复；连续 2 次修复失败须停改逻辑） | `.cursor/rules/focus-tiger-layered-bug-diagnostics.mdc` | Focus Tiger · 多层系统集成 bug 排查（layered-bug-diagnostics · 按需层） |
| `companion-contract` | Yin 陪伴契约（红线、并行开口通道、措辞与字面检查边界） | `focus-tiger/docs/COMPANION_CONTRACT.md` | §A 红线（Yin 不做什么） |
| `companion-debug` | 调试本地 AI companion（先定点、限日志、最多 3 轮、简单调试不升档） | `.cursor/rules/focus-tiger-companion-debug.mdc` | Focus Tiger · 调试本地 AI companion |
| `infra-snapshot` | 基础设施现状摘要（Worker/KV/entitlement/locale 等低频配置快照） | `focus-tiger/docs/INFRA_SNAPSHOT.md` | INFRA_SNAPSHOT — 基础设施现状摘要（非 SSOT） |
| `source-read-granularity` | 源码读取粒度（大文件先定位再片段读，控上下文 token） | `.cursor/rules/focus-tiger-source-read-granularity.mdc` | Focus Tiger · 源码读取粒度（控上下文 token · 按需层） |
| `feature-conflict-review` | 实现前功能冲突扫描（强度 / 语气 / 职责） | `focus-tiger/docs/FEATURE_CONFLICT_REVIEW.md` | 扫描三轴 |
| `background-network` | 非用户点击的网络请求（时机 / 写盘 / 慢网动效） | `focus-tiger/docs/BACKGROUND_NETWORK.md` | 实现前三问（强制） |
| `handtest-ready-urls` | 请人浏览器复测前须起 Vite 并给完整 http 测试链接 | `WORKFLOW.md` | 浏览器复测：链接先备好（强制） |
| `chat-openable-file-links` | 用户可见回复里文件须可点开、可定位（禁止只写反引号路径） | `WORKFLOW.md` | 用户可见回复：文件须可点开、可定位（强制） |
| `batch-before-human` | 减少人工测试与审核（能终端批量就不要整表请人） | `.cursor/rules/testing-strategy.mdc` | 减少人工测试与审核（batch-before-human · 强制） |
| `confide-class-blind` | Confide 按类盲测与冻表分工（R-Confide-Class） | `.cursor/rules/testing-strategy.mdc` | Confide 按类盲测与冻表分工（confide-class-blind · 强制） |
| `confide-en-first-qa` | Confide 功能测试英文第一优先 | `focus-tiger/docs/PRINCIPLES.md` | Confide 评测红线（R-0）· 评测语言 |

<!-- rules-authority-index:end -->

### 主题说明（人工）

| topicId | 允许在别处写什么 | 禁止 |
|---|---|---|
| `git-branch-model` | 「分支职责见 `WORKFLOW.md`」 | 再抄一份五列表 |
| `git-merge-main` | 「合并 main 门禁见 `WORKFLOW.md`」 | 另造「须 N 人审批」等未立项条款；Agent 代点合并 |
| `git-semver-release` | 「SemVer / 稳定 tag 见 `WORKFLOW.md` 语义化版本节」 | 主张开发期就开长期 `release/*` 线；平行复述完整 MAJOR/MINOR/PATCH 表与发版 SOP |
| `git-task-snapshot` | 「任务级保护见 `WORKFLOW.md`」；开工前脏树/数据迁移可一行引用 | 主张每次开工必打 `pre-*` tag；与稳定 `vX.Y.Z` 或 `INFRA_SNAPSHOT` 混称；平行复述六类表 |
| `git-agent-commit` | 「见 regression-lock「Commit 汇报与分支门禁」」（含自动 commit + **任务完成后默认 push 旁支/开 PR** + Git 同步分级汇总 + 下班前口令补漏 + **SCENARIO_TESTS 增量核对** + **TEST_TRACKER 碎片拼装**） | 主张「先问再 commit」；主张**每次** push 须口头授权；完整抄门禁条文；**主张可直推 `develop`/`main`**；把 develop 与 feature/fix **并列**成同等可推目标；同步时只报「已 push」无 commit 列表 / 无高风险标注 / 无 PR；把「下班前 Git 同步」做成合并 main / 生产部署 / 推进无关 PR；**下班前同步却不更新 SCENARIO_TESTS**；**下班前同步却不拼装 TEST_TRACKER 碎片** |
| `git-cross-session` | 「见 `WORKFLOW.md` 跨会话节」；对话交接摘要见 `session-handoff`，勿与本条混写 | 在 regression-lock 再写完整三步骤（门禁文件只保留一行指针）；把本条扩成交接模板 |
| `git-pr-next-step-gate` | 「开工/继续须先查有没有 PR 见 `WORKFLOW.md`」；常驻摘要见 `focus-tiger-pr-next-step-gate.mdc` | 主张只有 MERGED 才算完成；主张 Brief / PROCESS「下一步」可代替 `gh`；完整复述两问表 |
| `git-task-preflight` | 「开工预检见 `WORKFLOW.md` `git-task-preflight`」；常驻 `.cursor/rules/task-preflight.mdc`；脚本 `scripts/task-preflight.sh` | 主张术语表「待做」可单独当开工依据；把文档 sync 写成等口令；完整复述预检三结论 |
| `git-parallel-worktree` | 「并行写见 `WORKFLOW.md` 并行 worktree 节」；Cloud 旁支落本机见同节第 8 款（一行指针即可）；主仓切另一条功能旁支见同节第 9 款（一行指针）；`ISSUE_LEDGER.md` 已有行与 `TASKS.md` 同为共享热点，进度见 `issue-ledger` | 主张同目录并行写可接受；主张可在主仓点 Cursor Apply / checkout migrated branch；主张主仓可以 checkout 到另一条功能旁支；在非 SSOT 复述完整 SOP |
| `git-worktree-occupancy` | 「占用检测 / `.ft-session-lock` 见 `WORKFLOW.md`」；`releasable` **仅**锁占用态，**≠** develop-integrity（见 `git-feature-merge-preview`）；会话结束 N14 须报锁态 | 主张可按 OS mtime / git log 推断占用态；缺 `occupancy` 仍凭旁证当成可接管；主张可静默 stash 别人的脏树；完整复述清锁 SOP；把锁 `releasable` 说成主干可发布；把「锁可自动接管」扩成可静默 `worktree remove` |
| `git-worktree-hygiene` | 「闲置 worktree」口令见 `WORKFLOW.md` 第 6 款：**方案 A** `check:worktree-hygiene` → `worktree:hygiene-remove` dry-run → `--apply`（只拆 `propose_remove`）；**方案 B 扩大清点**（同口令 +「扩大清点」或授权自行确认）：`fetch develop` + `git worktree list` 全集 + `gh` MERGED/`headRefOid`/无 OPEN PR + **有意义脏改**判定（仅 `node_modules` 等不算要留源码）；squash 后 cherry 仍有 `+` 但 PR 已合且 oid 对齐 **可拆**；**不**删远端分支；不拆主仓 / `…-wt-develop-qa`；口令表「按清单清」= 仅 A | 主张 Agent 可静默 `worktree remove`；一见 dirty 就 report_only、不查 develop；**cherry+ 一律不拆**（忽略已 MERGED+oid）；每回合默认问要不要清盘；无口令即拆除；把 hygiene 与锁陈旧自动接管混成同一宽松标准；仅用 cherry 判定已合入；把 `…-wt-develop-qa` 列入 `propose_remove`；用 Finder 列表代替 `git worktree list` |
| `git-feature-merge-preview` | 「合入前研发自检 / 主干同步 / **develop-integrity**（≠ session-lock `releasable`）见 `WORKFLOW.md`」；`TEST_TRACKER` / `COLLAB` / PR 模板可一行引用两层验收（CI 合入 vs tip 关单） | 主张须等用户 Safari 确认才可开 PR / 合 develop；把 develop-integrity 与 session-lock `releasable` 混为一谈；笼统「纯文档」跳过冒烟（未按运行时路径白/黑名单）；完整平行复述 rebase/`comm -12` SOP |
| `git-develop-small-pr-run-merge` | 「合入 develop：CI 绿即可合并见 `WORKFLOW.md`」（旧称文档/小 PR Run 合并；现含运行时 PR）；regression-lock / PROCESS / COLLAB / docs.mdc 可一行引用 | 把合 develop 默认改回「只请你上 GitHub 手合」或「等人工测完再合」；把本条扩成合 `main` 或生产部署；下班前口令顺手推进无关 PR |
| `git-coordinator-never-merge` | 「总管会话永不合并见 `WORKFLOW.md`」；开场提示词见 `COORDINATOR_HANDBOOK.md` | 主张总管可 `gh pr merge` develop；把本条扩成实现会话也不再 CI 绿后合 |
| `prod-worker-deploy` | 「生产 Worker 须明确「部署」见 `WORKFLOW.md`」；cloud README 可一行引用 | 主张合入 develop / CI 绿即可 redeploy；把「同步」「发布」当成部署口令 |
| `git-pr-base-develop` | 「开 PR 须 `--base develop` + `--head` 本任务分支；见 `WORKFLOW.md`」；PROCESS 血统检查可一行引用 | 主张可省略 `--base` / `--head` 靠 GitHub 默认；日常 PR 默认可打 `main`；误开后仍等 CI 不立刻纠正 |
| `git-pr-open-close-gate` | 「禁止 Agent `gh pr close` 未合入 PR（除非用户当回合点名 #）；`pr edit` 不得认领他任务票；开完须核对 `headRefName`；删远程旁支前须 `gh pr list --head` 为空（#1412）；开 PR 后 Required 验收见 `git-pr-checks-after-create`；见 `WORKFLOW.md` 开 PR/关 PR 硬闸」 | 主张可因「开错/superseded」自动关 PR；主张可 `pr edit` 改别人刚开的 title 认领；并行写可共用主仓 checkout；关一张票后即可删远程旁支而不查同 head 上其它 open PR；开 PR 后不跑 `gh pr checks`、等用户自己发现 Expected |
| `git-pr-task-line-ref` | 「PR 须 `Closes #NNN`；仓库 auto-close 已关；见 `WORKFLOW.md`」 | 主张 Epic 用 `Relates to`（Linked pull requests 列会空）；主张仅用手动 Development 即可挂线且免误关；把活基线 Epic 当可关单子 Issue |
| `git-branch-health` | 「分支健康度见 `PROCESS.md`；`COLLAB` 可摘要」 | 主张把分支健康度普查勾成 develop Required / merge 硬拦；完整平行复述阈值表 |
| `regression-gate` / `bug-close-s7` | `DEV_WORKFLOW_QUALITY` 解释 why；`PROCESS` 一句话摘要 + 链接 | 在 COLLAB / docs.mdc 再写一整份 checklist |
| `doc-code-contract` | 在 ARCHITECTURE / TEST_TRACKER 链到本文 | 平行发明第二套 docs:check 语义 |
| `rules-authority` | 各处链到本索引 | 「以最后修改的文档为准」 |
| `browser-energy` | 「预览浏览器 / 进程收尾 / Cloud 独立会话 / 用户侧 `cd` 路径口径见 `focus-tiger-browser-energy.mdc`」；会话收尾闸见同文件「会话收尾闸」 | 复述完整条款或具体分钟/时长数值；主张把内置 Browser 当默认预览 / 窄屏特例可开；绕过 IDE Browser 硬闸；违反 SSOT 连续开放上限 / 续开不清零 / 精确时间戳汇报；起过 Vite/Playwright 却不在「待你知道」提醒收尾；给用户 `npm run dev` 却写省略号 / 占位 `cd` 路径；主张回合结束后还可以用命令输出再叫一轮模型；把收尾闸的秒数抄到别的文档 |
| `agent-token-cost` | 「控 Fast Request / 禁子 Agent / `Merged` 须新开会话见 `focus-tiger-agent-token-cost.mdc`」 | 复述完整条款；主张默认可并行 Task/explore；主张 Agent 可自行轮询全量 CI；主张 `Merged` 后可在同会话继续 |
| `agent-tool-budget` | 「工具调用预算分档 / 口令「开工」「继续」「大任务」见 `focus-tiger-agent-token-cost.mdc`」；执行：`session_gate.sh` / `tool_budget.sh` / `config.json`；只计探索；「继续」只留本 Chat；跨模块+单测+PR 用「大任务」；实现类冒烟见 `testing-strategy.mdc` | 平行写第二套软/硬上限数字；主张可无「继续」无限探索；主张每改一点就跑 smoke；主张硬顶后 New Agent / 新开 Chat 续同一任务；主张硬顶统计全部工具调用 |
| `e2e-local-budget` | 「本地 e2e 硬顶见 `testing-strategy.mdc`；执行：`run-e2e-changed` / `e2e-ci-guard` / `gate-local-heavy-e2e`」；regression-lock / agent-token-cost / WORKFLOW 可一行引用 | 主张本地可一次跑多个 changed spec；主张无 override 可跑全量；平行写第二套数字（如「最多 2 次」） |
| `visibility-ci-governance` | 「visibility CI 诊断/责任人/Required 顺序见 `WORKFLOW.md` visibility CI 治理节」；`PROCESS` Backlog 同条可一行引用 | 在 job 0% 绿时勾 Required；把「不等就合」当根因而跳过 Type C 导航子类 / 方案 A+workers:1；无周报仍声称 visibility 已治理 |
| `qa-develop-tip` | 「关单验收见 `TEST_TRACKER` 文首人工验收唯一基线」；可一句指向同文件「主干一次性关单验收」与 `KNOWN_RISKY_TEST_CHECKLIST` §0；`COLLAB` 可一行引用；须与 `git-feature-merge-preview` 两层验收并列理解；本机树见 `qa-develop-worktree` | 主张 feature/fix 试跑即正式关单验收；主张用过时 feature worktree / Support-only QA tree 代替当时 tip |
| `qa-develop-worktree` | 「固定 QA 树见 `WORKFLOW.md`」；合入后 `sync:qa-develop` + ①重启/硬刷新 ②一句变化；脏树 `check:qa-worktree-clean` / `recovery:`；Agent 写盘硬闸见 `focus-tiger-qa-develop-worktree.mdc` §5a | 主张在 QA 树开发/commit 或未提交改 `src`；主张每次新建 `…-wt-qa-develop-tip`；Cloud 假装已在 Mac pull；为收尾停掉 QA `:5173` Vite；主张 `5173` 正在测时抢端口或 `git switch` 正在出码的目录 |
| `qa-batch-human-test` | 「口令「批量人工测试」见 `TEST_TRACKER`」；PROCESS / COLLAB 可一行引用 | 让用户自己翻 PR 历史拼待测项；把清单当成已关单 |
| `qa-pass-coverage-split` | 「标已通过须覆盖分工见 `TEST_TRACKER`」；regression-lock / docs.mdc 可摘要硬拦 | 主张 e2e 绿即可关单；笼统「测试 OK→已通过」且不写 e2e/人工各覆盖哪些场景 |
| `branch-freshness` | 「freshness / 实现状态判断见 regression-lock「分支新鲜度」」 | 落后 >0 仍声称代表 develop / 正式邀测或状态判断却不报落后数；把 Brief 措辞当 git 事实 |
| `release-blocker-ledger` | 「缺陷分级 / `check:open-blockers` 见 `TEST_TRACKER`；发版硬闸见 regression-lock「发布候选门禁」」 | 平行发明第二套逾期/分级口径；发版前省略 legacy 提醒；把漏标 `Fixes:` 的技术性补正当成产品向「降级放行」 |
| `z-index-registry` | 「层叠见 `Z_INDEX.md`」 | 平行另造第二份 z-index 分配表 |
| `protected-paths` | 「付款/解锁/请茶入口见 `00-protected-paths.mdc`」 | 把 Support CTA 写成可被叠层默认全选；合入前不跑 `test:payment-contract` |
| `risk-mitigation-playbook` | 「中高风险落地降险见 `RISK_MITIGATION_PLAYBOOK.md`」；`WORKFLOW` 可一行入口 | 把降险切片写成可跳过 Dispatcher / 可先挂产品钩子再补动画 / 可另造简化兜底；在非 SSOT 完整复述四件套+红线 |
| `interaction-feedback` | 「点击反馈见 `INTERACTION_FEEDBACK_PRINCIPLES.md`；已知静默见 `SILENT_BEHAVIORS.md`」；PR 模板 / Cursor 规则可引用 Q1–Q2；第三问见 `feature-conflict-review` | 把逻辑测绿当成点击可感知验收；把有意沉默留白不进白名单；在非 SSOT 复述六条全文 |
| `recommend-most-reasonable` | 「列多个方案须给最合理项见 `focus-tiger-recommend-most-reasonable.mdc`」；regression-lock / DEV_WORKFLOW_QUALITY / PROCESS / docs.mdc 可一行引用 | 主张列出选项即可、Agent 不必表态；完整复述条款；用本条代替用户拍板或代点 Merge |
| `session-handoff` | 「口令「生成交接」见 `focus-tiger-session-handoff.mdc`」；PROCESS / COLLAB / WORKFLOW 跨会话节 / docs.mdc / TEST_TRACKER 可一行引用 | 完整复述交接模板字段；主张交接摘要可代替人工关单 / 可跳过 push+PR；把本条与 `git-cross-session` 混成同一条 |
| `issue-ledger` | 「账本进度见 `focus-tiger-issue-ledger.mdc`」；WORKFLOW 并行热点 / docs.mdc / `ISSUE_LEDGER.md` 文首可一行引用 | 主张功能 PR 可改总表已有长格；把问题闭环进度写入验收碎片目录；本轮做拼装折进总表 |
| `multi-task-session` | 「同一会话连续多任务见 `focus-tiger-multi-task-session.mdc`」；`focus-tiger-core` / `PROCESS`「一次一任务管改动范围」可一行引用 | 主张一会话只能做一个任务；主张衍生任务可顺手实现；主张多任务可共用一个 PR；把「一次一任务」误解为一会话一任务；完整复述准入/停止条件全文 |
| `brief-before-user-visible` | 「B 类须 Brief 见 `WORKFLOW.md`」；按需层 `focus-tiger-brief-before-user-visible.mdc`；`agent-tool-budget` / `PROCESS` Task Brief 节 / `focus-tiger-core` 可一行引用 | 主张「立刻开工」可跳过 Brief；主张 Agent 可自行把 B 类降为 A 类；平行复述 A/B 表与 Stage 1/2 对照全文 |
| `ci-failure-triage` | 「CI/smoke 失败且缺日志见 `focus-tiger-ci-failure-triage.mdc`」；`agent-token-cost` §5–§6 / `focus-tiger-core` 按需索引可一行引用 | 复述 Step A–C 全文；主张可无日志先 grep；主张失败分析摘要可臆测；把合 develop / §7 关单门禁写进本条 |
| `git-dependabot-merge-discipline` | 「Dependabot 合入纪律见 `WORKFLOW.md`」；`ci-failure-triage` / `agent-token-cost` / `focus-tiger-core` 可一行引用 | 做成 husky / git 钩子；把 `statusCheckRollup` 历史 FAILURE 加总当还红；同一 PR 又 rebase 又 Update branch；冒烟绿仍空转等可见性；把 Playwright/TS 大版本当默认可合 |
| `pr-smoke-failure-classes` | 「种类表 / 菜单走完门闩见 `PR_SMOKE_FAILURE_CLASSES.md`」；`ci-failure-triage` Step 0 / PR 模板 / WORKFLOW CI 边界可一行引用 | 主张每个 PR 仍必跑 `menu-full-reachability`；完整复述四种根因表；主张可无限重跑 |
| `ui-bug-triage` | 「UI/交互回归且缺锚点见 `focus-tiger-ui-bug-triage.mdc`」；`agent-token-cost` §5 / `focus-tiger-core` 按需索引可一行引用 | 复述 Step A–C 全文；主张可无复现/锚点先全仓 grep；主张分析会话可无限探索；把合 develop / §7 关单门禁写进本条 |
| `layered-bug-diagnostics` | 「多层系统集成 bug 见 `focus-tiger-layered-bug-diagnostics.mdc`」；`focus-tiger-core` 按需索引可一行引用；与 `ui-bug-triage` 并列（UI 先锚点，本条针对权限/进程/音频/系统 API） | 复述四步全文；主张可先猜测性改逻辑；主张连续 2 次失败后仍可盲试；把合 develop / §7 关单门禁写进本条 |
| `companion-debug` | 「调试本地 AI companion 见 `focus-tiger-companion-debug.mdc`」；实验室脚本路径/命名/已测候选见 `LAB_SCRIPT_CONVENTIONS.md`（勿复述路径表）；docs.mdc / PROCESS 可一行引用 | 复述完整条款或循环上限数字；主张可无范围「全面改善」；主张可读完整 `turns.jsonl` / 日志目录；把 `CompanionModePicker` / Idle PiP 误套成本条 |
| `source-read-granularity` | 「大文件片段读见 `focus-tiger-source-read-granularity.mdc`」；`agent-token-cost` §7 / `focus-tiger-core` 按需索引可一行引用 | 复述完整阈值表或流程；主张 ≥400 行源码默认可整文件 Read；平行写第二套行数门槛 |
| `infra-snapshot` | 「Worker/KV/entitlement 现状见 `INFRA_SNAPSHOT.md`」；`ENV_CONFIG` 只链规则；接云任务前可读摘要 | 在 `ENV_CONFIG` 再维护「仓库事实」大表；把 Secret 值写进摘要；未经「部署」口令更新 `prod_worker_version` |
| `feature-conflict-review` | 「实现前冲突扫描见 `FEATURE_CONFLICT_REVIEW.md`」；PR 第三问 / Cursor 规则 / `SCENARIO_TESTS` 文首可一行引用 | 发现冲突仍先实现再问；主张文档改动可跳过扫描后默认执行；在非 SSOT 复述三轴全文；与 `risk-mitigation-playbook` / 已好清单混成同一条 |
| `scenario-tests-eod-sync` | 「下班前 Git 同步须增量核对 `SCENARIO_TESTS.md` 见 regression-lock 第 7 条 / `PROCESS` Git 同步节奏」；`git-agent-commit` 可一行引用 | 下班前 sync 只 push 不更新场景剧本；整份重写 SCENARIO_TESTS；把 TEST_TRACKER 碎片复制进场景正文 |
| `scenario-gwt-priority` | 「场景 E2E 优先级 P0/P1/P2 见 `SCENARIO_TESTS_GWT.md` §编写规范 + `generate-scenario-tests-gwt.py`」；`.cursor/rules/focus-tiger-scenario-gwt-priority.mdc` 可一行引用 | 把 0–1 秒补句排期表当 E2E 优先级；手改 GWT 优先级列；新增场景不打五维清单 |
| `scenario-r1-amendment` | 「首包用户故事场景新增 / 增补规范见 `SCENARIO_TESTS_R1.md` §0」；`.cursor/rules/focus-tiger-scenario-r1-amendment.mdc` / `PROCESS` Git 同步节奏 step 0 可一行引用 | 把纯文案 / 单表单 / 窄屏 / 老用户迁移写进 R1；新增故事缺六字段；单批超过 15 检查点不拆批；凭模拟结论把 TEST_TRACKER 标「已通过」 |
| `tracker-eod-sync` | 「下班前 Git 同步须拼装 `TEST_TRACKER` 碎片见 regression-lock 第 7 条 / `PROCESS` Git 同步节奏 step 0b」；`git-agent-commit` / `TEST_TRACKER.md`「拼装触发」P1 可一行引用 | 下班前 sync 只 push 不跑 `tracker:assemble`；在功能 PR 里拼装；把碎片直接复制进 `SCENARIO_TESTS` |
| `background-network` | 「后台网络三问见 `BACKGROUND_NETWORK.md`」；PR 模板 / Cursor 规则可引用三问；PROCESS / Brief 可一行引用 | 主张请求快就可以和动效重叠；主张未变化也可无条件覆盖本地副本；只测请求成败当验收；在非 SSOT 复述三问全文 |
| `chat-openable-file-links` | 「文件须可点开见 `WORKFLOW.md`」；core / user-action-steps / alwaysApply 摘要可一行引用 | 主张反引号路径就算链接；未明确要求就 `open_resource` / 访达 `open -R`；完整复述旧版四条必须；把代码围栏当打开文件的替代；静默复制到 Desktop 不先问 |
| `batch-before-human` | 「减少人工测试与审核见 `testing-strategy.mdc`」；core 按需索引 / user-action-steps 可一行引用 | 已有批量命令仍把整表交给人逐条点；把离线筛选说成口径已上涨 |
| `confide-en-first-qa` | 「Confide 功能测试英文第一优先见 `PRINCIPLES.md` R-0 评测语言」；`testing-strategy.mdc` / 路由跟进清单可一行引用 | 主张只测中文即可关单；主张 CR-02「英文这次不改」等于英文空态可长期接受；完整复述评测语言条 |

**审批人数**：当前**没有**单独的「PR 须 N 人 approve」规则；合并 `main` 的人工闸门是 `WORKFLOW.md`「项目负责人本人在 GitHub 网页上执行」。若以后要加 branch protection 人数，只改 `WORKFLOW.md` 并更新本表。

---

## 承担「项目规则 / 流程规范」角色的文档清单

### A. 工作流 / 门禁 / Agent 行为（本索引主战场）

| 文档 | 角色 |
|---|---|
| [`WORKFLOW.md`](../../WORKFLOW.md)（仓库根） | **SSOT**：分支模型、合并 main、SemVer / 稳定 tag、**任务级保护（git 快照决策）**、跨会话冲突、并行 worktree、**固定 QA develop 树**、**合入 develop（CI 绿）**、**总管永不合并**、**生产 Worker 部署口令**、**A/B 类 Brief 开工门禁** |
| [`COORDINATOR_HANDBOOK.md`](./COORDINATOR_HANDBOOK.md) | Grok 协调员开场提示词 + 条款索引（**非** SSOT；合入权见 `git-coordinator-never-merge`；不再开 Cursor 本机总管 Chat） |
| [`.cursor/rules/focus-tiger-brief-before-user-visible.mdc`](../../.cursor/rules/focus-tiger-brief-before-user-visible.mdc) | **按需层**：B 类用户可见改动开工前须锁 Brief（`brief-before-user-visible`；条文 SSOT 在 `WORKFLOW.md`） |
| [`.cursor/rules/focus-tiger-chat-openable-file-links.mdc`](../../.cursor/rules/focus-tiger-chat-openable-file-links.mdc) | Agent 摘要：文件须可点开、可定位（**非** SSOT；条文在 `WORKFLOW.md`；`chat-openable-file-links`；**alwaysApply**） |
| [`.cursor/rules/focus-tiger-regression-lock.mdc`](../../.cursor/rules/focus-tiger-regression-lock.mdc) | **SSOT**：回归锁完工门禁、Commit 汇报、Bug close §7、**分支新鲜度**、**发布候选门禁**（open blockers）门禁条文 |
| [`.cursor/rules/focus-tiger-browser-energy.mdc`](../../.cursor/rules/focus-tiger-browser-energy.mdc) | **SSOT**：预览浏览器与能耗（默认 Safari；硬禁 IDE Browser MCP + hooks；临时解禁有连续时长上限；Vite/Playwright 收尾；Cloud 独立会话；用户侧 `cd`/`npm run dev` 路径口径） |
| [`.cursor/rules/focus-tiger-agent-token-cost.mdc`](../../.cursor/rules/focus-tiger-agent-token-cost.mdc) | **SSOT**：Agent Token Cost（禁子 Agent / 禁轮询长 CI / 禁擅自全量 e2e；hooks 硬闸） |
| [`.cursor/rules/focus-tiger-recommend-most-reasonable.mdc`](../../.cursor/rules/focus-tiger-recommend-most-reasonable.mdc) | **SSOT**：列多个方案时须同时给出「我认为最合理的」（`recommend-most-reasonable` / N14b） |
| [`.cursor/rules/focus-tiger-session-handoff.mdc`](../../.cursor/rules/focus-tiger-session-handoff.mdc) | **SSOT**：会话交接（口令「生成交接」；`session-handoff`） |
| [`.cursor/rules/focus-tiger-issue-ledger.mdc`](../../.cursor/rules/focus-tiger-issue-ledger.mdc) | **SSOT**：问题账本落账 + 旁路 `issue-entries/`（`issue-ledger`；**按需加载，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-multi-task-session.mdc`](../../.cursor/rules/focus-tiger-multi-task-session.mdc) | **SSOT**：会话内多任务连贯执行（准入/停止条件；`multi-task-session`；**alwaysApply**） |
| [`.cursor/rules/focus-tiger-ci-failure-triage.mdc`](../../.cursor/rules/focus-tiger-ci-failure-triage.mdc) | **SSOT**：CI/Smoke 失败排查前置检查（先 gh 取日志、后探索；探索最多 5 轮；`ci-failure-triage`；**按需加载，非 alwaysApply**） |
| [`WORKFLOW.md`](../../WORKFLOW.md) § Dependabot / 依赖 bump 合入纪律 | **SSOT**：Dependabot / `bump` 合入（`git-dependabot-merge-discipline`；Agent 规则，**不开钩子**） |
| [`PR_SMOKE_FAILURE_CLASSES.md`](./PR_SMOKE_FAILURE_CLASSES.md) | **SSOT**：PR smoke 失败种类 + 菜单走完门闩（`pr-smoke-failure-classes`） |
| [`.cursor/rules/focus-tiger-ui-bug-triage.mdc`](../../.cursor/rules/focus-tiger-ui-bug-triage.mdc) | **SSOT**：UI/交互回归排查前置检查（先取 git/复现锚点、后探索；探索最多 5 轮；`ui-bug-triage`；**按需加载，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-layered-bug-diagnostics.mdc`](../../.cursor/rules/focus-tiger-layered-bug-diagnostics.mdc) | **SSOT**：多层系统集成 bug 排查（诊断先于猜测性修复；连续 2 次修复失败须停改逻辑；`layered-bug-diagnostics`；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-companion-debug.mdc`](../../.cursor/rules/focus-tiger-companion-debug.mdc) | **SSOT**：调试/优化桌面本地 AI companion（先定点、限日志、循环上限、简单调试不升档；`companion-debug`；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-source-read-granularity.mdc`](../../.cursor/rules/focus-tiger-source-read-granularity.mdc) | **SSOT**：源码读取粒度（大文件先定位再片段读；`source-read-granularity`；**按需加载，非 alwaysApply**） |
| [`.cursor/rules/testing-strategy.mdc`](../../.cursor/rules/testing-strategy.mdc) | **SSOT**：本地 e2e 硬顶（`e2e-local-budget`）、减少人工测试与审核（`batch-before-human`）、E2E 关闭/点击诚信与失败诊断 |
| [`.cursor/rules/focus-tiger-interaction-feedback.mdc`](../../.cursor/rules/focus-tiger-interaction-feedback.mdc) | Agent 摘要：可点击交互 PR 必答 0–1s / 沉默白名单（**非** SSOT；全文见 `INTERACTION_FEEDBACK_PRINCIPLES.md`；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-feature-conflict-review.mdc`](../../.cursor/rules/focus-tiger-feature-conflict-review.mdc) | Agent 摘要：实现前冲突扫描（**非** SSOT；全文见 `FEATURE_CONFLICT_REVIEW.md`；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-scenario-gwt-priority.mdc`](../../.cursor/rules/focus-tiger-scenario-gwt-priority.mdc) | Agent 摘要：场景 E2E 优先级 P0/P1/P2 五维打标 + GWT 生成器重跑（**非** SSOT；全文见 `SCENARIO_TESTS_GWT.md` §编写规范；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-scenario-r1-amendment.mdc`](../../.cursor/rules/focus-tiger-scenario-r1-amendment.mdc) | Agent 摘要：首包用户故事场景准入 / 六字段 / 单批上限（**非** SSOT；全文见 `SCENARIO_TESTS_R1.md` §0；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-background-network.mdc`](../../.cursor/rules/focus-tiger-background-network.mdc) | Agent 摘要：非用户点击网络请求须答三问（**非** SSOT；全文见 `BACKGROUND_NETWORK.md`；**glob 注入，非 alwaysApply**） |
| [`.cursor/rules/focus-tiger-docs.mdc`](../../.cursor/rules/focus-tiger-docs.mdc) | Agent 摘要兜底（**非** SSOT；只摘要 + 指向权威） |
| [`DEV_WORKFLOW_QUALITY.md`](./DEV_WORKFLOW_QUALITY.md) | 质量工作流**叙事**（why/how）；门禁条文以 regression-lock 为准 |
| [`PROCESS.md`](./PROCESS.md) | 协作组织、进度速览、Git **操作节奏**摘要；政策指向 SSOT |
| [`COLLAB.md`](./COLLAB.md) | Task Brief / 角色协作约定；**SSOT**：共用机制核对须写结论句（第七节）；验收 tip 规则引用 `TEST_TRACKER` |
| [`DOC_CODE_CONTRACT.md`](./DOC_CODE_CONTRACT.md) | **SSOT**：文档↔代码结构对齐机制 |
| [`RISK_MITIGATION_PLAYBOOK.md`](./RISK_MITIGATION_PLAYBOOK.md) | **SSOT**：中高风险功能落地降险（四件套 + 架构红线；索引 `risk-mitigation-playbook`） |
| [`FEATURE_CONFLICT_REVIEW.md`](./FEATURE_CONFLICT_REVIEW.md) | **SSOT**：实现前功能冲突扫描（强度 / 语气 / 职责；索引 `feature-conflict-review`） |
| [`BACKGROUND_NETWORK.md`](./BACKGROUND_NETWORK.md) | **SSOT**：非用户点击的网络请求实现前三问（时机 / 写盘 / 慢网动效；索引 `background-network`） |
| **本文件 `RULES_INDEX.md`** | **SSOT**：规则主题 → 权威映射 + 检测入口 |
| [`TEST_TRACKER.md`](./TEST_TRACKER.md) | 验收表维护规则；**SSOT**：关单级人工验收只认 `origin/develop` tip；**SSOT**：标「已通过」覆盖分工（`qa-pass-coverage-split`）；**SSOT**：批量人工测试口令（`qa-batch-human-test`）；**SSOT**：缺陷分级与处理承诺（`release-blocker-ledger`） |
| [`COVERAGE_GAP_AUDIT.md`](./COVERAGE_GAP_AUDIT.md) | **SSOT**：功能模块 vs smoke/e2e 覆盖对照、永不自动化清单、unit\*→smoke 分类（§7）、Honesty/i18n 发布口径 |
| [`Z_INDEX.md`](./Z_INDEX.md) | **SSOT**：产品 z-index 层叠登记 + Idle 常驻 chrome（遮罩 dim 消费者） |
| [`SCENARIO_TESTS.md`](./SCENARIO_TESTS.md) | 场景剧本权威 |
| [`SCENARIO_TESTS_R1.md`](./SCENARIO_TESTS_R1.md) | 首包用户故事模拟测试计划；**SSOT**：新增用户场景增补规范（§0，`scenario-r1-amendment`） |
| `./scripts/git-sync-safe.sh`（仓库根） | 推送前体检脚本（非政策正文） |

### B. 产品 / 设计 / 架构权威（语义 SSOT；一般不进 rules-authority 指纹检测）

| 文档 | 权威主题 |
|---|---|
| `PRODUCT_POSITIONING.md` | 品牌与产品战略 |
| `FROM_APP_TO_CULTURE.md` | **文化探索方向锁**（From App to Culture；App→Slack；废除证据门；§13 PO 评审；五空间 IA §8.2；无运行时；从属定位稿 + PRINCIPLES） |
| `SLACK_COMMUNITY_GUIDELINES.md` | **Slack 实验室公约草案**（Quiet Room · Support 分流 · 隐私红线；从属 `FROM_APP_TO_CULTURE` §8） |
| `MVP_PRODUCT_DEFINITION.md` | MVP 用户 / JTBD / 指标 / 付费假设 |
| `FREE_PAID_MATRIX.md` | 功能×免费/付费×接线差距对账（**方向锁 / SSOT**；从属 MVP §五；含 2026-11-26 Mind Fitness 场景/功能映射） |
| `FOCUS_COINS.md` | 寅币（Focus Coins）+ Yin's Collections：隔离 B 轨、花园 vs 珍藏、清供 8、序列帧铁律（**方向锁 2026-08-20**；运行时见 `task-focus-coins`；日封顶 Step D = A 见 `task-yin-coin-daily-cap-economy`） |
| `GROWTH_METRICS_CHARTER.md` | **成长指标治理 SSOT**：多轨 registry · persona 回归 · 公式版本迁移 · QA seed 契约（`audit:growth-metrics` in `docs:check`） |
| `GROWTH_JOURNEY.md` | **成长旅程 V1 方向锁**（首页一行加极细短轨迹；详情不写九十天天数；圆点只读莲花计入分钟，阶段有本地下限；无百分比、无五维分数；从属定位稿 + 成长章程） |
| `PRACTICE_PAPER.md` | **练习观察纸方向锁**（Practice Paper；挂在成长旅程详情下半部；一张 Sit & Breath 卡 + 一句最近节奏；无健康分 / 无拓扑；界面第一刀见 T24；从属定位稿 + 成长旅程） |
| `inner-development-daily-noticing.md` | **`inner-development-daily-noticing`**：人的内在成长叙事 + **Daily Noticing** 缺口（非治疗；固定问句轮换、第一刀零生成；痛苦信号走倾诉安全层；不进首包；从属定位稿） |
| `GROWTH_JOURNEY_IMPLEMENTATION.md` | **成长旅程 V1 实现说明**（阶段门槛 + persona 落点；阶段函数与导入取较大值已落地；首页短轨迹与详情已接；从属方向锁） |
| `REMOTE_PARAM_CANDIDATES.md` | **远程参数化候选审计 + PO 拍板**（2026-09-12）：五条门槛 · 伪远程 vs KV · ①权重KV→②莲花花园KV→③寅币经济评估（`task-yin-coin-daily-cap-economy` · Step D = A 已锁）· Stretch/好奇/冷却这次不做 |
| `INFRA_SNAPSHOT.md` | **基础设施现状摘要**（Worker/KV/entitlement/locale/CI 等低频配置；`infra-snapshot`）；非 SSOT，过期读源文件 |
| `ENV_CONFIG.md` | **环境密钥隔离规则**（客户端禁 Secret；dev/prod；CI Secrets 时机）；现状事实见 `INFRA_SNAPSHOT` |
| `PRODUCT_MOMENTS.md` | Five Moments |
| `NOTICING_ONE_LINE.md` | **觉察一句 / Route X 方向锁**（收回桌面现场生成；第一份安装包打开同一入口；中文「觉察一句」；英文 Thought Drop 已点头；不存原句；从属定位稿） |
| `INNER_MIRROR.md` | **`inner-mirror`**：Inner Mirror / 内在镜子方向锁（T105；同一入口第二层默认关；12/8 日期不因本项移动；周回看走更新；无运行时） |
| `COMPANION_CONTRACT.md` | **陪伴契约 SSOT**（`companion-contract`）：红线 C-01–C-11、并行开口通道、措辞与字面检查边界；T55；**无运行时** |
| `companion-contract-known-gaps.md` | **陪伴契约已知漏网登记**（`companion-contract-known-gaps`）：字面抓不住类型、扫描通道外遗留、风险与后续手段；T55-more02；**无运行时** |
| `CO_PRACTICE_POSITIONING.md` | **人机共修口径一页纸**（T56）：叠加定位；已实现 / 未实现对照；从属 `PRODUCT_POSITIONING` + **C-11**；**无运行时** |
| `PERSONAL_GROWTH_ENGINE.md` | **个人成长引擎四层对照**（T105）：上下文 / 状态 / 选练 / 学习；本机日记收窄；**无运行时** |
| `CO_PRACTICE_GIFT_ART.md` | **共修纪念画方向锁**：请茶谢礼的练习版；触发 A/B/C 形状（数字后定）；礼物轨 ≠ 货架轨；**不排期**；**无运行时** |
| `late-night-behavior-inventory.md` | **深夜相关行为只读盘点**（T56 跟进）：披毯 / 0–6 免责 / Work Transition / 提醒族；能否承接自设收工时间；**无运行时** |
| `CALM_ACTION_WISDOM.md` | **Calm Action Wisdom** 内容规范 + 70 条 CMS（行为时刻；与 Quiet Line / Daily Wisdom / 静思典藏分池；**无运行时**） |
| `CONTEMPLATIVE_ARCHIVE.md` | **静思典藏层**（Contemplative Archive）：长期纪念文学 + 12 条候选；第一枚印 = 芥子须弥；**无新运行时** |
| `CORE_LOOP.md` | 单次会话状态机叙事 |
| `ARRIVE_MOMENT_DESIGN.md` | Arrival 交互详规 |
| `LIGHT_PROGRESSION_DESIGN.md` | 光影渐进 |
| `PRINCIPLES.md` | 硬性红线（**用户体验优先** / **Confide 评测 R-0** / 经济可持续 / **菜单逃生舱** / 非 MVP-only） |
| `COMPLIANCE.md` | **可检验硬约束索引**（检查方式：机器 / 评审 / 契约用例；测试弱化闸 `check:test-weakening`；合并前评审 prompt）。**不**替代 PRINCIPLES / ARCHITECTURE / PRIVACY_NOTICE / COMPANION_CONTRACT |
| `MENU_CHROME_CENSUS.md` | **角落按钮 vs ⋯/抽屉对照** + 菜单治理四条进度（从属 PRINCIPLES 逃生舱；**无新运行时**） |
| `HOME_INVENTORY.md` | **首页入口总账**（Phase 0；以代码为准；每个入口一条归宿；**无新运行时**） |
| `HOME_LAYOUT.md` | **首页 v2 空间结构方向锁**（Phase 0；改口 H0 的左栏数字与 Begin Practice；三区 / 窄屏 / 开关；**无新运行时**） |
| `HOME_LAYOUT_OPEN_ITEMS.md` | **T0-1b 结论**（窗口宽度、右栏陪伴行、补登入口、上次练习字段；**无新运行时**） |
| `LABEL_HINT_TIP_STANDARDS.md` | **说明信号分层方向锁**（Label / tooltip / 脉冲 / 一次性气泡；同屏 1 脉冲；账本列定义；从属交互反馈）。圆点考古附录 `SITE_DISCOVERY_DOT_CENSUS.md`；按控件总账 `LABEL_HINT_TIP_AUDIT.md` |
| `INTERACTION_FEEDBACK_PRINCIPLES.md` | 点击接收反馈 vs 结果反馈 vs 已知静默（`interaction-feedback`） |
| `FEATURE_CONFLICT_REVIEW.md` | 实现前冲突扫描（`feature-conflict-review`）；对照剧本仍是 `SCENARIO_TESTS.md` |
| `SILENT_BEHAVIORS.md` | 设计上就该没反应的白名单（从属上条） |
| `ARCHITECTURE.md` | 模块边界 / 2D 主线 |
| `ANTI_PLAGIARISM_LAYER.md` | **防剽窃层**（品味云 ∪ YPE 云 ∪ 句包 overlay；准入四问 + 值得保护四测；≠ 支付 / 备份 / Confide 路由） |
| `YIN_PERSONAL_MEMORY.md` | 阿寅个人记忆架构 V1（方向锁；≠ 练习云备份 / Journey Log / turns.jsonl） |
| `YIN_PERSONALIZATION_ENGINE.md` | Yin Personalization Engine V1（方向锁；L0/L1 本地运行时；L2 契约/Consent/身份已拍、ingest 已合；V2 白名单 insight + 服务器 algorithmVersion；≠ 品味层 / Memory store / Qwen；同属防剽窃层） |
| `CONFIDE_EXECUTABLE_INTENTS.md` | Confide 可执行意图白名单 V1（层 3 前规则路由；CI → Tool Registry；≠ 开放域 Agent） |
| `LOCAL_AI_SCENARIOS_V1.md` | 本地 AI 场景规划 V1（轨道 A/B/C；Tool Registry 演进；≠ Auto-Operating 入口） |
| `LOCAL_AI_SCENARIOS_E2E_MAPPING.md` | Local AI 意图表 E2E 抽取对照（能力规划 vs 场景 AS GWT；未抽条目建议单测层） |
| `LOCAL_AI_OPERATING_LAYER.md` | Local AI Operating Layer 方向锁（Auto-Operating ≠ Confide；只设计无运行时；Backup/Update/MCP 不进 Confide V1） |
| `product-knowledge-base.md` | **产品知识库**分类/字段/三库拆分 + 第一周功能短答（**无运行时**；≠ Confide 语料、≠ 帮助中心、≠ 接地练习脚本） |
| `task-briefs/task-confide-kb-retrieval-wiring.md` | **Confide 知识库检索接线**方向锁（Q1/Q2/Q4/Q5 已拍板；Q3 未命中口径见下行闸门 Brief） |
| `task-briefs/task-confide-kb-routing-gate.md` | **Confide 知识库路由闸门**（B 类 · **PO 已点头 2026-09-22** · 语义二分类 + 未命中/未就绪诚实空态、禁止 generate；**无本闸运行时**；开工须新 Chat） |
| `task-briefs/task-kb-scaled-production.md` | **产品知识库规模化生产**（自动圈定 + 权威源起草 + 分级核验；Epic/Tracker 只做候选主题；**PO 已拍板**；**无运行时**；拍板 ≠ 开工脚本） |
| `LOCAL_AI_SCENARIO_EXPANSION_REVIEW.md` | Local AI 扩场景会审输入（#462；已结案 → PO 决策） |
| `LOCAL_AI_SCENARIO_EXPANSION_DESIGNER_PRE_REVIEW.md` | 设计师预审（#475；已由 PO 决策 supersede） |
| `LOCAL_AI_SCENARIO_EXPANSION_PO_DECISION.md` | **产品负责人正式拍板**（2026-08-28；Phase 1 · 非自动 runtime） |
| `LOCAL_AI_WEB_MOUNT_PO_DECISION.md` | **Web 本地 AI 挂载 PO 拍板**（2026-09-01；暂不立项 · 须 PO 书面翻 flag 重评） |
| `EMOTION_BIBLE.md` | 情绪 / 互动 |
| `SCENE_ANIMATION_WIRING.md` | 场景 → 动画接线（时刻 × 档位；v1 Slice A） |
| `FLOWER_BLOW_WELCOME_DESIGN.md` | Day1/久别吹花鼓励：策略 C、同日 XOR 欢迎池、观察式文案、分阶段落线（未接线前以本文为准） |
| `HINTS_WIRING.md` | 场景 → Hint 接线（时刻 × 互斥/门闩/批次；对标动画接线管法） |
| `CHARACTER_BIBLE.md` | 角色设定 |
| `DESIGN.md` | 产品语义与玩法 |
| `SANCTUARY_UI_ART_DIRECTION.md` | 栖居主屏 + 次级表面**唯一美术 SSOT**（A 语义 / B `#id` / C 主屏补丁 / D Presence·Drawer·Collections）；**不**覆盖断点 / z-index / 三球 / 寅币账本；C.3 实施前玩法仍以 `DESIGN.md` 为准 |
| `RESPONSIVE_LAYOUT.md` | 窄屏 / 移动布局 |
| `LAYOUT_VISUAL_REGRESSION.md` | **布局视觉回归方案 SSOT**（Playwright `toHaveScreenshot` 壳层；阶段 A 开关 `FT_LAYOUT_VIS_SNAP`；12/8 前无 e2e 实现） |
| `SHARED_RESOURCES.md` | 共享资源波及面 |
| `TODAY_PRACTICE_SEMANTICS_AUDIT.md` | **「今日算不算练过 / 已同坐」语义 SSOT**（完成账本 vs celebrated / Journey / DORMANT / 留存；新功能判断前先查） |
| `EDGE_CASES.md` | 边角观察册 |
| `RETENTION_FUNNEL.md` | 留存漏斗事件 |
| `MONETIZATION_INTENT_FUNNEL.md` | 付费意愿漏斗事件（本地） |
| `ONBOARDING_HINTS.md` / `HONESTY_BRIDGE_CTA.md` 等 | 对应功能详规（Hints 文案/tier；接线见 `HINTS_WIRING.md`） |
| `TASKS.md` | 任务序列（排期，非门禁）。新状态不改本文件，见 `docs/task-entries/readme.md` |
| `EPIC_COVERAGE_AUDIT.md` | **存量 Epic 覆盖度审计**（已合并 PR / 任务书与 SSOT / 代码仲裁层 ↔ #627–#647+#742+#792+#793+#648 切片） |
| `planning/task-lines-epic-draft.md` | 开发任务线 Epic 建库草案（线名与关系；Issue 编号以 GitHub 为准） |

仓库根若干同名文件（如 `SCENARIO_TESTS.md`）仅为**指针**，权威在 `focus-tiger/docs/`。

### C. 检测与 CI

| 机制 | 命令 / 路径 |
|---|---|
| 统一入口 | `cd focus-tiger && npm run docs:check` |
| 本机制 | `rules-authority-doc-check.js` ← registry |
| 文档-代码 | `gate` / `hints` / `state` 三类 `*-doc-check.js` |
| CI | `.github/workflows/focus-tiger-doc-contract-check.yml` |
| PR 轻量冒烟 | `.github/workflows/pr-smoke.yml`（Required on `develop`） |
| 菜单走完（nightly / 合入 develop） | `.github/workflows/menu-full-reachability.yml`（非 Required；不进 `pr-smoke.yml`。见 `pr-smoke-failure-classes`） |
| 全量 e2e（夜间+手动） | `.github/workflows/focus-tiger-e2e-full.yml`（**`schedule` 读默认分支 YAML，现为 `develop`**；见 `ENV_CONFIG.md` §3） |
| 11/27 手测原话 e2e（夜间+手动，非合入闸） | `.github/workflows/focus-tiger-handtest-original-sentence.yml`（只跑 ticket-2 / ticket-3 spec；发布门闩的机器半边，见 `WORKFLOW.md`「用户原话检查」第 7 款） |
| 布局视觉回归（方案草案 · 未启用） | `.github/workflows/focus-tiger-layout-visual-baseline.yml.example`（dispatch + 日更 compare；SSOT `LAYOUT_VISUAL_REGRESSION.md`；**勿**在无 spec 时改名为 `.yml`） |
| 环境与密钥规则 | `docs/ENV_CONFIG.md` · 现状摘要 `docs/INFRA_SNAPSHOT.md` |

---

## 新增规则时怎么做

1. 在 `RULE_AUTHORITY_TOPICS`（registry）增加一行：`id` / `ssotPath` / `ssotSection` / 必含断言 / 禁止矛盾短语 / 复述指纹。  
2. **只在 SSOT 文件**写完整条款。  
3. `npm run rules:doc-sync` 刷新本页机器块。  
4. 其它文档若需提及 → 一行引用。  
5. `npm run docs:check` 须绿。

---

## 修订记录

> **本日志为历史记录**，当前生效规则请查阅各主题 **SSOT 源文件**（见上方索引表），**不要以本日志任意一条历史记录作为当前依据。**

| 日期 | 说明 |
|---|---|
| 2026-12-26 | 新增 `git-dependabot-merge-discipline`：合依赖只看当前 Required、只变基一次、应用 vs cloud 可并行、禁止空转等可见性。SSOT `WORKFLOW.md`；读检查见 `ci-failure-triage`。**不开钩子**。 |
| 2026-12-14 | 扩展 `git-parallel-worktree` 第 9 款：主仓要切到另一条功能旁支时，Agent 终端 `git checkout` / `git switch` 直接拒绝，只允许 `git worktree add` 到并列目录。执行 `gate-main-feature-switch.sh`。不替代「主仓 + develop」pre-commit 闸。SSOT `WORKFLOW.md` |
| 2026-12-12 | `browser-energy` 增加「会话收尾闸」：回合结束收掉本会话仍在跑的 Agent 命令，不按命令名字区分；拒绝输出通知再叫模型。执行 `gate-session-tail.sh` / `reap-session-tails.sh`。不新开 rules-authority 主题。硬顶秒数只留在钩子脚本里。 |
| 2026-12-04 | 产品表新增 `LAYOUT_VISUAL_REGRESSION.md`（布局 `toHaveScreenshot` 方案锁；阶段 A 不进 PR smoke）。不进 rules-authority 机器块 |
| 2026-12-01 | `git-coordinator-never-merge`：总管只留 Grok 协调员，不再开 Cursor 本机总管 Chat；五 Bot 一律只读。N18 枢纽加音符面板与菜单行入口。SSOT `WORKFLOW.md`；索引 [`COORDINATOR_HANDBOOK.md`](./COORDINATOR_HANDBOOK.md) |
| 2026-11-30 | 新增 `git-coordinator-never-merge`：本机总管 / 协调员永不 `gh pr merge`（含 develop）；实现会话仍走 `git-develop-small-pr-run-merge`。索引 [`COORDINATOR_HANDBOOK.md`](./COORDINATOR_HANDBOOK.md)。SSOT `WORKFLOW.md` |
| 2026-11-28 | `git-feature-merge-preview` / `git-task-preflight`：用户原话检查须先在 `origin/develop` 上红再修到绿；合入口仍 CI 绿；未经用户点过的原话挡首包不挡合并。SSOT `WORKFLOW.md`。不新开 rules-authority 主题 |
| 2026-11-24 | 产品表新增 `COMPLIANCE.md`（硬约束索引 + 测试弱化闸 + 合并前评审 prompt）。脚本 `scripts/check-test-weakening.mjs`；接线 pre-commit / `test:pr-smoke`。不进 rules-authority 机器块 |
| 2026-11-28 | 新增 `git-hub-pr-smoke-discipline`：并行枢纽只留 1 OPEN 功能 PR、红底座不叠刀、禁止 skip 推、桌面单测注入 platform、机器块 batch merge。SSOT `WORKFLOW.md` N18；按需 `.cursor/rules/focus-tiger-hub-pr-smoke-discipline.mdc` |
| 2026-11-21 | 新增 `git-task-preflight`：开工前 `scripts/task-preflight.sh`；git 为唯一真相；同一轮修文档；CI `task-doc-sync`。SSOT `WORKFLOW.md`；常驻 `.cursor/rules/task-preflight.mdc` |
| 2026-11-13 | 冒烟失败处理：先归类 + 同种类补丁上限（`ci-failure-triage`）；E2E 禁止假关 / 失败诊断 / 正式构建对齐（`testing-strategy.mdc`）；不扩大必过关卡 + 静态拦截仅建议配套（`PR_SMOKE_FAILURE_CLASSES.md`）。不新开 rules-authority 主题 |
| 2026-11-12 | `pr-smoke-failure-classes`：超长菜单走完从 Required `test:pr-smoke` / pre-push 拿掉（改菜单路径也不再加跑）。nightly + 合入 develop 后仍跑。**已废止**：改菜单路径时 `pr-smoke` 额外一步仍算必过关 |
| 2026-11-09 | T99：必跑冒烟改为机械闸（`pre-push` `test:e2e:smoke`、行数闸前移、玻璃卡读挂载开关）。SSOT 仍 `PR_SMOKE_FAILURE_CLASSES.md`；常驻 `.cursor/rules/focus-tiger-pr-smoke-gates.mdc`。**已废止**：仅靠 `pre-push` 跑 `test:e2e:startup` 即视为必跑已拦 |
| 2026-11-05 | 新增 `git-pr-next-step-gate`：下一步须先查**有没有 PR**（OPEN 也算开发可能已完成）；合没合只决定待合 vs 已在 develop。SSOT `WORKFLOW.md`；常驻 `.cursor/rules/focus-tiger-pr-next-step-gate.mdc` |
| 2026-10-29 | 产品表新增 `CO_PRACTICE_GIFT_ART.md`（共修纪念画方向锁；A/B/C 形状；礼物轨 ≠ 货架；**不排期**；不进 rules-authority 机器块） |
| 2026-11-09 | 收敛 `chat-openable-file-links`：默认须 Markdown + GitHub https；**禁止**未明确要求时 `open_resource` / 访达 `open -R`；本机绝对路径改可选。SSOT `WORKFLOW.md` + `.cursor/rules/focus-tiger-chat-openable-file-links.mdc` |
| 2026-10-17 | 新增 `pr-smoke-failure-classes`：PR smoke 失败四种根因 + 菜单走完移出默认必跑（nightly / 合入 develop / 路径触发仍跑）。SSOT `PR_SMOKE_FAILURE_CLASSES.md`；`ci-failure-triage` 增 Step 0 归类与重跑上限 1 次 |
| 2026-10-15 | 扩展 `confide-class-blind`：R-Confide-No-Symptom-List。Confide 问答修复禁止按症状扩说法名单；允许改判定机制、补事实卡（不补问法）或安全分类机制。SSOT `PRINCIPLES.md`；测试纪律仍 `.cursor/rules/testing-strategy.mdc`。不新开 rules-authority 主题 |
| 2026-10-13 | A6：`src/main.js` ESLint `no-use-before-define`（仅变量）进 `test:smoke`（`lint:main-use-before-define`）；#1139 夹具必须红。SSOT `DOC_CODE_CONTRACT.md` |
| 2026-10-13 | A5：husky `pre-push` 强制 `test:e2e:startup`（`__FT_APP_READY__` + 无 pageerror）；仅 `.md`/`.mdc` 可跳过。SSOT `.cursor/rules/testing-strategy.mdc` + `WORKFLOW.md` git-worktree-occupancy 钩子行 |
| 2026-10-01 | 新增 `multi-task-session`：同一会话可连续多任务（准入/停止条件、一 PR 一任务、stacked PR、衍生任务只登记）；澄清「一次一任务」= 改动范围非一会话一任务。SSOT `.cursor/rules/focus-tiger-multi-task-session.mdc`；`focus-tiger-core` 一行引用 |
| 2026-09-29 | 新增 `batch-before-human`：能终端批量就不要整表请人；扩面先筛再真发。SSOT `.cursor/rules/testing-strategy.mdc` |
| 2026-09-29 | 新增 `layered-bug-diagnostics`：多层系统集成 bug（权限/进程/音频/系统 API）须先加可观测性、禁止第一轮猜测性改逻辑；连续 2 次修复失败须停改逻辑补诊断。SSOT `.cursor/rules/focus-tiger-layered-bug-diagnostics.mdc`；glob 覆盖 voice/speech/audio/permission（含大小写）；与 `ui-bug-triage` 并列 |
| 2026-09-26 | 扩展 `chat-openable-file-links`：须 Markdown + **本机绝对路径**；立刻看须 `open_resource` + Finder `open -R`；要单独一份须先问 Desktop/Downloads 或 commit+GitHub |
| 2026-09-22 | 产品表：`task-kb-scaled-production.md`（知识库规模化生产算法；过程性文档降为候选主题；正文只信 locale/规则源码）。不进 rules-authority 机器块 |
| 2026-09-22 | 产品表：`product-knowledge-base.md`（三库拆分 + 5 条现网对照短答；急救型无固定心理审核人 → 不接入 Local AI）。不进 rules-authority 机器块 |
| 2026-09-21 | 新增 `brief-before-user-visible`：B 类用户可见改动开工前须 PO 点头 Brief；「立刻开工」不能跳过；有疑问默认 B 类。SSOT `WORKFLOW.md`「用户可见改动：Brief 开工门禁」；按需层 `.cursor/rules/focus-tiger-brief-before-user-visible.mdc`；`agent-tool-budget` / `PROCESS` / `focus-tiger-core` 一行引用。示范：Confide Stage 1（A）vs Stage 2 切真路由（B） |
| 2026-09-16 | 产品表：`EPIC_COVERAGE_AUDIT.md`（存量线覆盖）+ `planning/task-lines-epic-draft.md` 指针；同日建库 #792 音景 / #793 栖居壳层。不进 rules-authority 机器块 |
| 2026-09-16 | 产品表：`FOCUS_COINS.md` / `REMOTE_PARAM_CANDIDATES.md` 寅币日封顶 Step D = A 已锁（`task-yin-coin-daily-cap-economy`）；persona CI `focusCoinsPersonaRegression.js`。不进 rules-authority 机器块 |
| 2026-10-15 | 新增 `issue-ledger`：新问题只在 `ISSUE_LEDGER.md` 加一行稳定摘要；之后进度写 `docs/issue-entries/`；并行 PR 不改同一格；本轮不做拼装。SSOT `.cursor/rules/focus-tiger-issue-ledger.mdc` |
| 2026-09-10 | 修订 `agent-tool-budget`（#700 后补漏）：`Read` 计次对齐 `source-read-granularity`（200/400；大 `limit` 仍计）；连续 8 次探索无改文件先软停；软/硬顶与 `session-handoff` 强制探索快照；「大任务」开工须先列预期文件/函数清单。 |
| 2026-09-10 | 修订 `agent-tool-budget`：hook **只计探索类**；硬顶不拦改文件/git/约定 smoke；「继续」只留本 Chat（禁止 New Agent 续同一任务）；跨模块+单测+PR 用口令「大任务」。数字仍以 `config.json` + `focus-tiger-agent-token-cost.mdc` 为准。 |
| 2026-09-10 | 新增 `agent-tool-budget`：三档工具调用预算（qa 28 / impl 50 / large 80 硬顶）+ 口令「开工」「继续」「大任务」；执行 `session_gate.sh` + `tool_budget.sh`；「继续」继承档位并重置计数；实现类冒烟纪律见 `testing-strategy.mdc`。SSOT `focus-tiger-agent-token-cost.mdc` 新节 |
| 2026-09-09 | Brief 共用机制核对：须写点名结论句（SSOT `COLLAB.md` 第七节）；清单扩 `SHARED_RESOURCES` §4.1–4.2、`Z_INDEX` Idle chrome。不另起总册、不进新 rules-authority 主题 |
| 2026-09-09 | `git-pr-task-line-ref`：新增 `.github/workflows/task-line-ref-check.yml` 软提醒；`backfill-open-pr-task-line-refs.sh` 支持 `--merged`；回填 #663–#672 → #644/#637。SSOT `WORKFLOW.md` |
| 2026-09-08 | 收窄 `git-pr-task-line-ref`：`Closes` 数量按 Issue 类型区分——切片/审计一 PR 一 Closes；Epic 允许多 Closes（耦合信号）；Dependabot/bump 不挂线。移除 `#558`/`#559` 误挂 `#630`。SSOT `WORKFLOW.md` |
| 2026-09-08 | 修订 `git-pr-task-line-ref`：仓库 auto-close 已关；Epic/切片 PR 统一 `Closes #NNN` 以填充 Projects Linked pull requests 列；`Relates to` 仅作 auto-close 重开时的回退。SSOT `WORKFLOW.md` |
| 2026-09-08 | 防剽窃层 §3.2.2 补分析师脚注：Dispatcher 同现 B+C = t0/t1；YPE V1 不进 C 不是漏项。不进 rules-authority 机器块 |
| 2026-09-07 | 新增 `git-pr-task-line-ref`：PR 描述须引用所属任务线 Issue；Epic 用 `Relates to`、审计/切片用 `Closes`；禁止对 Epic 用 `Closes`。SSOT `WORKFLOW.md`「PR 描述须引用所属任务线 Issue」 |
| 2026-09-06 | 产品表新增 `CONTEMPLATIVE_ARCHIVE.md`（静思典藏层；12 候选；芥子须弥 = 第一枚纪念印；不进 rules-authority 机器块） |
| 2026-09-06 | 防剽窃层补 **兑现清单**（`ANTI_PLAGIARISM_LAYER.md` §3.2.2）：现网≠冻表才算真保护。不进 rules-authority 机器块 |
| 2026-09-06 | 防剽窃层补 **值得保护四测**（`ANTI_PLAGIARISM_LAYER.md` §3.2）；与准入四问正交；`PRINCIPLES.md` 加「云端防剽窃与护城河」指针。不进 rules-authority 机器块 |
| 2026-09-02 | 产品表新增 `ANTI_PLAGIARISM_LAYER.md`（防剽窃层方向锁；不进 rules-authority 机器块；准入四问从 PROCESS 品味层 Backlog 收口到该 SSOT） |
| 2026-09-02 | 新增 `ci-failure-triage`：CI/smoke/PR checks 失败且用户未附日志时须先 `gh` 取失败摘要（Step A），禁止无信号探索性 grep；探索最多 5 轮后停下问用户。SSOT `.cursor/rules/focus-tiger-ci-failure-triage.mdc`；`agent-token-cost` §5–§6 补「摘要须基于 Step A 日志」指针；不改变 push/PR / 合 develop / §7 关单 |
| 2026-09-02 | 扩展 `agent-token-cost`：`Merged` 硬断点 + 新会话模型一行速查表；`PROCESS`「本地 Cursor 能耗」增 P0 显眼小节（只指路 SSOT） |
| 2026-09-02 | `SANCTUARY_UI_ART_DIRECTION.md` 升为 A–D 四层唯一美术 SSOT（补 D 次级表面；不进 rules-authority 机器块） |
| 2026-09-02 | 产品表新增 `SANCTUARY_UI_ART_DIRECTION.md`（栖居主屏视觉；不进 rules-authority 机器块；不覆盖断点 / z-index） |
| 2026-09-01 | 新增 `tracker-eod-sync`：口令「请安排下班前的 Git 同步」时若 `tracker-entries/` 有任意碎片须另开 `docs/*` PR 跑 `tracker:assemble`。SSOT `TEST_TRACKER.md`「拼装触发」P1 + regression-lock 第 7 条 + `PROCESS` step 0b。原「≥5 必拼」降为 P2 WARN |
| 2026-09-01 | 扩展 `branch-freshness`：实现状态判断（含随口提问）须 freshness；新增「地面真相优先级」（git 事实 > Brief 措辞）；`agent-token-cost` 区分验证类 vs 探索类 git 检查不受省 token 约束。SSOT 仍 regression-lock + agent-token-cost |
| 2026-08-27 | 新增 `LOCAL_AI_OPERATING_LAYER.md`：Auto-Operating ≠ Confide；只设计无运行时 |
| 2026-09-23 | 新增 `scenario-gwt-priority`：`SCENARIO_TESTS_GWT.md` §编写规范 + `generate-scenario-tests-gwt.py` 五维 P0/P1/P2 自动打标；Agent 规则 `focus-tiger-scenario-gwt-priority.mdc` |
| 2026-08-26 | 新增 `scenario-tests-eod-sync`：口令「请安排下班前的 Git 同步」须先增量核对并更新 `SCENARIO_TESTS.md`（文首日期 + 升格场景；勿整份重写）。SSOT regression-lock 第 7 条 + `PROCESS` Git 同步节奏 step 0。本次升格 **AF–AK**（Presence / Yin Memory / Overlay / Backup / Newsletter / PiP gate） |
| 2026-08-24 | L0 实验室脚本约定 `LAB_SCRIPT_CONVENTIONS.md`（只指路：路径 / 调用 / 命名 / 陷阱 / 候选索引）。PROCESS 文首 + `companion-debug` 可检索。不锁生产默认 |
| 2026-08-24 | 第一批 alwaysApply 收窄：`companion-debug` / `background-network` / `interaction-feedback` / `feature-conflict-review` 四份 Cursor 规则改为 `alwaysApply: false` + globs（打开匹配路径时注入）。regression-lock / docs 拆分另任务 |
| 2026-08-23 | 新增 `companion-debug`：调试/优化桌面本地 AI companion 须先定点、限读最近一条日志、测试循环有上限、简单调试不升 High/Max。SSOT `.cursor/rules/focus-tiger-companion-debug.mdc`。不覆盖 `CompanionModePicker` / Idle PiP |
| 2026-08-22 | 新增 `background-network`：非用户点击的网络请求实现前须答时机 / 写盘 / 慢网动效三问；SSOT `BACKGROUND_NETWORK.md`；现网触点审计 + 三条修复任务只立项不修运行时 |
| 2026-10-16 | `git-worktree-hygiene`：`WORKFLOW.md` 补口令表（按清单清 / 扩大清点 / 自行确认）、方案 A/B 分档、B 可拆四条件与 meaningful 脏改、cherry 假阳性用 MERGED+`headRefOid` 覆盖 |
| 2026-10-11 | `git-worktree-hygiene`：`WORKFLOW.md` 补标准三步、脏树已合入仍 `propose_remove`、扩大清点（`MERGED` PR / 脚本盲区 `-wt-` 与 squash cherry 假阳性）；拆盘只删目录、保留分支 |
| 2026-08-20 | `git-worktree-hygiene`：本机按清单清收成 `npm run worktree:hygiene-remove`（dry-run / `--apply` 只拆 `propose_remove`）；仍须口令；不删远端分支；不拆主仓 / `…-wt-develop-qa` |
| 2026-08-20 | 新增 `session-handoff`：口令「生成交接」+ 阶段性任务后输出结构化交接摘要；SSOT `.cursor/rules/focus-tiger-session-handoff.mdc`；与「批量人工测试」同级；不改变 push/PR / 合 develop / 人工关单 |
| 2026-08-16 | 新增 `feature-conflict-review`：实现前对照 `SCENARIO_TESTS.md` 扫强度错位 / 人设语气 / 职责重叠；有冲突须等用户拍板（优先于默认执行）；SSOT `FEATURE_CONFLICT_REVIEW.md`；PR 三问 Q3；Cursor 规则 + `SCENARIO_TESTS` 文首索引 |
| 2026-12-04 | 新增 `git-pr-checks-after-create`：开 PR 后同一回合 `gh pr checks` 验收 `pre-merge with develop` / `task-doc-sync` / `test:pr-smoke`；缺则 worktree 空提交补救；SSOT `WORKFLOW.md`「开 PR 后 · Required checks 验收」 |
| 2026-10-25 | `git-pr-open-close-gate` 补：**#1412** — 省略 `--head` 把 T48 票挂在 T46 旁支；删远程旁支连带 Close 未合入 PR。开完须核对 `headRefName`；删 `refs/heads` 前 `gh pr list --head` 须为空 |
| 2026-10-24 | 新增 `git-pr-open-close-gate`：`--head` 必填、禁止 Agent 关未合入 PR（#1406）、禁止 `pr edit` 认领他任务票；SSOT `WORKFLOW.md`「开 PR / 关 PR 硬闸」 |
| 2026-08-15 | 扩展 `git-parallel-worktree`：Cloud 旁支落到本机须 `worktree add`，禁止主仓 Apply / checkout migrated branch（超时 + 抢 5173/主仓检出）。SSOT `WORKFLOW.md` 并行 worktree 第 8 款 |
| 2026-08-15 | 新增 `qa-develop-worktree`：固定 `…-wt-develop-qa` 关单/批量测树、Vite `:5173` 常驻；合入 develop 后 `npm run sync:qa-develop` 并汇报是否重启 + 一句变化；feature 开发树不变。SSOT `WORKFLOW.md` |
| 2026-09-23 | 新增 `visibility-ci-governance`：visibility workflow 近 200 run 0 绿诊断（Type A/B/C；Type C 含静态服导航超时子类）、方案 A+workers:1 组合、26/20 分层修复顺序、周报责任人、Required 前过渡期 PR 须贴 run；SSOT `WORKFLOW.md`；刷新 `PROCESS` Backlog 条 |
| 2026-08-14 | GitHub 默认分支改为 `develop`：`schedule` 读默认分支 YAML（现为 `develop`），不必再为 cron 把 workflow 同步到 `main`；见 `ENV_CONFIG.md` §3 |
| 2026-08-14 | 新增 `recommend-most-reasonable`：列 ≥2 个开放方案时须同时给出「我认为最合理的」；SSOT `.cursor/rules/focus-tiger-recommend-most-reasonable.mdc`；N14b |
| 2026-08-14 | 统一 Git/验收五档：任务完成后默认 push 旁支+开 PR（本机=Cloud）；合入 develop = CI 绿（`git-develop-small-pr-run-merge` 扩到运行时 PR）；人工测试与合入解耦；新增 `qa-batch-human-test`、`prod-worker-deploy`；§7「已修复」仍须人工测 |
| 2026-08-14 | 新增 `interaction-feedback`：点击接收反馈 ≠ 结果反馈；已知静默白名单 `SILENT_BEHAVIORS.md`；SSOT `INTERACTION_FEEDBACK_PRINCIPLES.md`；PR 模板 + Cursor 规则两问 |
| 2026-08-11 | 扩展 `git-worktree-hygiene`：`propose_remove` 接受 `git cherry origin/develop HEAD` 无独有补丁（squash 友好），不再仅靠 tip 祖先检查 |
| 2026-08-11 | 新增 `git-worktree-hygiene`：口令「请清理闲置 worktree」+ 只读 `check:worktree-hygiene`（含最后 commit 时间）；N14 会话结束须报锁态；与 occupancy Prompt 3 对齐「客观依据 + 不可逆须人工确认」 |
| 2026-08-11 | 强化 `git-worktree-occupancy`：`last_heartbeat` + 默认 60m 陈旧阈值（`FT_SESSION_LOCK_STALE_MS`）；陈旧/releasable 可接管须 history 留痕；husky pre-commit `gate-session-lock-precommit`；**禁止主仓 develop 检出写/commit** |
| 2026-10-12 | 新增 `protected-paths`：付款/解锁/请茶受保护入口 + 付款可点击契约 `test:payment-contract`（进 `test:pr-smoke`）。SSOT：`.cursor/rules/00-protected-paths.mdc`；层级数字仍只认 `z-index-registry` / `Z_INDEX.md` |
| 2026-08-27 | 新增 `source-read-granularity`：大源码文件（≥400 行）先 Grep 定位再片段 Read；SSOT 在 `focus-tiger-source-read-granularity.mdc`；`agent-token-cost` §7 交叉引用 |
| 2026-08-11 | 新增 docs 数值复述一致性门禁：`check-docs-consistency.js` 并入 `docs:check` / `test:smoke`；首条 claim=`browser-energy-duration`（下游复述 SSOT 连续开放时长数字须红；回归见 `check-docs-consistency.test.js`）；PR 模板补 `.cursor/rules/*.mdc` 强制项 |
| 2026-08-11 | 定稿 `browser-energy` 临时解禁路径：连续开放时长上限 + 续开不清零 + 精确时间戳汇报；下游文档（含 PROCESS）**禁止复述具体分钟数**，只指针引用 SSOT（`focus-tiger-browser-energy.mdc`） |
| 2026-08-08 | 审计笔记：2026-08-01 六笔（含 `92effa4` Frozen）曾临时卸保护直推 `develop`；记入 `DEVELOP_DEBT_INVENTORY` §0.1；支撑同日 `git-agent-commit` 禁直推口径（#190） |
| 2026-08-08 | 修正 `git-agent-commit` 下班前口令：禁止直推 `develop`/`main`；同步=旁支 push + 开/更新 base=develop PR；废止「可推 develop/feature/fix」并列写法（regression-lock 第 5–7 条） |
| 2026-08-08 | `qa-develop-tip`：允许引用 `TEST_TRACKER`「主干一次性关单验收」+ KnownRisky §0；禁止 Support-only / 过时 worktree 冒充 tip |
| 2026-08-08 | 扩展 `browser-energy`：用户可见的 `cd` + `npm run dev`（及等价预览命令）须写可直接复制的绝对路径，禁止省略号/占位路径（用户拍板强制） |
| 2026-08-07 | 新增 `git-pr-base-develop`：开 PR 须显式 `--base develop`；发版备忘 main 已提前含 #164（见 `WORKFLOW.md`） |
| 2026-08-06 | 新增 `e2e-local-budget`：本地 e2e 硬顶 1 spec/次；`run-e2e-changed` + `e2e-ci-guard` + `gate-local-heavy-e2e`（deny）；修正 WORKFLOW/PROCESS「临时本机全量」为已废止/CI 收口 |
| 2026-08-06 | 新增 `risk-mitigation-playbook`：中高风险功能落地降险 Playbook（四件套 + 架构红线 + 落地清单）；SSOT 在 `RISK_MITIGATION_PLAYBOOK.md`；`WORKFLOW` 仅入口引用 |
| 2026-08-04 | 新增 `git-develop-small-pr-run-merge`：develop 文档/小 PR 在 CI 绿后默认弹 Cursor Run 合并；SSOT 在 `WORKFLOW.md`；与合 `main` / 运行时大 PR / 下班前口令区分 |
| 2026-08-03 | 新增 `git-feature-merge-preview`：合入 develop 前须 worktree 预览确认；develop-integrity ≠ session-lock `releasable`；可执行 rebase 交集判定（`comm -12`）；两层验收与 `qa-develop-tip` 并列；SSOT 在 `WORKFLOW.md`；PR 模板 checkbox |
| 2026-08-02 | 新增 `qa-pass-coverage-split`：标「已通过」须写清 e2e/自动化已锁 vs 人工已覆盖场景（防记入≠验证到位）；SSOT 在 `TEST_TRACKER`；regression-lock 摘要硬拦 |
| 2026-08-02 | 扩展 `git-worktree-occupancy`：`.ft-session-lock` 必填 `occupancy`（`active` / `releasable`），不以 mtime 猜占用；检测脚本解析并区分 exit；SSOT 在 `WORKFLOW.md` |
| 2026-08-02 | 新增 `release-blocker-ledger`：缺陷分级 + `check:open-blockers`；发版硬闸在 regression-lock「发布候选门禁」；SSOT 记录格式在 `TEST_TRACKER` |
| 2026-08-01 | 新增 `git-branch-health`：分支健康度即时纪律 + `check:all-branches-health` 双周普查（非 CI Required）；SSOT 在 `PROCESS.md` |
| 2026-07-31 | 收紧 `browser-energy`：**取消窄屏/口头开 IDE Browser 特例**；改为默认硬禁——`deny-ide-browser-mcp` 一律 deny `cursor-ide-browser`（`beforeMCPExecution` + `preToolUse`）；窄屏验收改 Safari 响应式 / Playwright（不再以「窄屏特例」开内置 Browser） |
| 2026-07-31 | 扩展 `agent-token-cost`：CI 红 / 多文件冲突本地验证预算（先摘要、问新 worktree、本地最多 1 轮、最终 push+CI）；`WORKFLOW` 并行 worktree 补 3a 短引用 |
| 2026-07-30 | 新增 `git-worktree-occupancy`：`.ft-session-lock` + 开工三条硬规则 + `check:worktree-occupancy`；SSOT 在 `WORKFLOW.md` |
| 2026-07-29 | 新增 `qa-develop-tip`（关单验收只认 `origin/develop` tip）、`branch-freshness`（邀测前 `check:branch-freshness`）、`z-index-registry`（`Z_INDEX.md`） |
| 2026-07-29 | 收窄「请安排下班前的 Git 同步」：默认可推仅非运行时（文档/规则/脚本注释）；业务代码·状态机·待确认 diff 单独列出不 flush；汇总须标有无业务逻辑改动（regression-lock 第 7 条） |
| 2026-07-29 | 新增 `agent-token-cost`：禁子 Agent / 禁轮询长 CI / 禁擅自全量 e2e（SSOT：`focus-tiger-agent-token-cost.mdc` + hooks） |
| 2026-07-26 | 扩展 `browser-energy`：Vite/Playwright 进程收尾提醒 + Cloud「独立会话」提醒（用户拍板养成习惯） |
| 2026-07-25 | **[已废止，见 SSOT 当前条文]** 新增 `browser-energy`：默认 Safari 预览；Cursor 内置 Browser 仅窄屏特例且最长 10 分钟（该「窄屏特例 + 数值复述」口径已由 2026-07-31 硬禁取代；时长细则以 `focus-tiger-browser-energy.mdc` 当前正文为准，勿以本条为现依据） |
| 2026-07-23 | 固定口令「请安排下班前的 Git 同步」语义：只 push `develop`/`feature`/`fix` + 分级汇总；不合并 main、不推进 PR（见 regression-lock 第 7 条） |
| 2026-07-23 | 新增 `git-parallel-worktree`：并行 Cursor 写会话须 `git worktree` 隔离；SSOT 在 `WORKFLOW.md` |
| 2026-07-23 | 补强 `git-agent-commit`：Git 同步 / 批量 push 须「分级汇总」（commit 列表 + 高风险单独标注）；与 Cursor user rule 对齐方向 |
| 2026-09-24 | 新增 `chat-openable-file-links`：用户可见回复里仓库文件须 Markdown + GitHub https，禁止只写反引号路径；立刻打开须 `open_resource`。SSOT `WORKFLOW.md` |
| 2026-11-24 | 新增 `git-task-snapshot`：任务级保护（默认分支+PR；加码六类；≠ 稳定 tag / `INFRA_SNAPSHOT`）；SSOT `WORKFLOW.md` |
| 2026-07-23 | 初版：盘点规则文档、指定主题 SSOT、接入 `rules:doc-check`，收敛 commit/跨会话等平行复述 |
