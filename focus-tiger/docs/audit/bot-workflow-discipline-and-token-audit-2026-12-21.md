# 全体 Bot 工作流程纪律、近期违规浪费与规则盲区全面审计报告

- **审计时间**：2026-12-21 20:35（UTC+8，北京时间）
- **审计性质**：只读全面审计（未修改任何共享技能、产品代码、账本、他人 Routine，未在 Armstrong Mac 上执行命令）
- **对照基线**：仓库 `IhiroArmstrong/Ihiro-PetGarden001` `origin/develop` `c5d2e0d7d`（2026-12-21 20:26 UTC+8）；共享技能目录 `/home/box/agent-data/workflows/`；共享电脑 `/workspace` 现场；2026-12-20 10:00（UTC+8）至今的高消耗 Bot 抽查记录。

---

## 一、本周 Grok Bot 用量分布（背景数据）

- **统计周期**：2026-12-18 至 2026-12-21（UTC），Ultra 套餐
- **总消耗**：每周额度已用 **60.6%**（与套餐内其他应用共享；其中 Grok Bot 占 **56.8%**），重置时间 **2026-12-25 20:43（UTC+8）**；额外用量余额 **$37.82**。
- **各 Bot 占全部 Grok Bot 用量比例**：
  - **三位修复 Bot 合计 63%**：Fixie-修复甲 **25%**、Fixie-修复乙 **19%**、Fixie-修复丙 **19%**
  - **Grokie 合计 20%**：非例行对话 18%、每天跨 Bot 进展与修复计划查重同步 1%、已删例行 1%
  - **其余 5 位专职 Bot 合计 17%**：Checkerie-PR 范围核对员 **6%**、Coordie-协调员&总管 **4%**、Ledgie-账本盯盘员 **4%**、Audie-队列巡检员-日历 **2%**、Clerkie-治理文员 **1%**
- **核心结论**：**Grokie + 三位修复 Bot 合计占 83% 用量**，是本次违规排查与新增纪律最该聚焦的主链路。

---

## 二、现行全体 Bot 工作流程纪律完整盘点

已核对 `/home/box/agent-data/workflows/` 下全部 6 个共享技能（`token-cost-and-pr-merge-pacing`、`reduce-local-approval-prompts`、`pending-manual-test-simulate`、`worktree-lightweight-assets`、`after-phase-skill-distill`、`samatia-home-layout-phase`）、仓库文档 `focus-tiger/docs/BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md` 以及公共记忆。

### A. 已知 2026-12-20 拍板的多 Bot 协作降本纪律（对应你提到的几条）

对应 `token-cost-and-pr-merge-pacing` §5 与 `BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md` §四（原 4 大条，第 4 条含 2 个子项，合称 5 子项；若连同同日拍板的「代码统一归口」或「Mac 运维单次执行」并计即 6 条）：
1. **截图「单点看图 + 精选回传」**：同一批高清截图由测试执行者一次性看完写完整四维结论；上游主对话与统筹 Bot 不重复全量读原图，仅在异常或对比时精选 1–2 张。
2. **共享电脑 `/workspace` 与活跃 `.bundle` 目录「合入即清」**：PR 合入 `develop` 后顺手清理对应旧 `.bundle`、已合本地旧分支与遗留 `wt-*`，使 `/workspace/next-batch-bundles/` 只留真正待推的活跃包。
3. **共享磁盘盘点「单人扫盘 + 定点补漏」**：共享电脑可直接读取的文件/分支/`.bundle` 由 1 位 Bot 一次扫完出总表，仅对留在某 Bot 对话里未落盘的少量内容定点补导。
4. **派单前「10 秒前置事实快检」**：统筹派单前先快速核对页面按钮/链接/接口导出名等前置事实，避免下游带过时假设空跑。
5. **同站点小页面「改完与走查一次脚本合测」**：不拆成两位 Bot 重复搭环境。

### B. 除上述之外，现行已落盘的其它 7 大类工作流程纪律

1. **代码修改统一归口与 Mac 运维单次执行**（`reduce-local-approval-prompts`、`BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md` §二）
   - **代码统一归口**：所有产品代码修改由 Grokie 分流给三位 Fixie 在共享 Linux 电脑并行改代码、出零冲突 `.bundle`，再由 Grokie 汇总成一条本机口令批量 `git push` 并开 PR；其余专职 Bot 不单兵写代码、不单独上 Mac 推 PR。
   - **Mac 线上运维单次跑完**：凡需 Armstrong Mac 登录态的操作（如 Cloudflare KV / Worker 部署），必须在共享电脑先静检完整参数、跨目录依赖、键名与复测脚本，合成一条命令或口令一次跑完，严禁在 Mac 上边试边改。
   - **本机只读边界**：已提交到 GitHub 的内容从远端读；Mac 本机只放开项目目录内只读查看，写入/推送/删除保留确认。

2. **重型模拟测试 4 条铁律 + 四维结论硬要求**（`pending-manual-test-simulate`）
   - 凡遇「待人工测试」须立刻执行模拟鼠标点击测试；测试链接必带小写 `/?product=1`；必须输出四维结论（Bug / 体验 / UI 排版 / 是否可接受），并明确「模拟测试 ≠ 账本人工验收已通过」。
   - **4 条铁律（本机与全体 Bot 通用）**：① 强制拆两回合（本机拆两回合；Bot 派 Bot 在单轮内先脚本探测落盘并自动关进程，再只读摘要和关键截图写结论并清理）；② 严禁独立长驻保活进程，须单条自包含短命脚本（2–5 分钟内 `finally` 自动 kill）；③ 单批聚焦 1 条场景线（≤10–15 检查点、4–6 张图）；④ 产物已落盘就不重跑。

3. **开发接线、Bot 间派单与本地 E2E 防卡顿 6 条纪律**（`token-cost-and-pr-merge-pacing` §4）
   - 接线前先 30 秒核对正式构建契约（严禁接 DEV-only 调试钩子）；
   - 单测先锁正式路径与 DEV 缺席分支，再开浏览器 E2E；
   - 本地 E2E 强制单项目 `--project=chromium`（禁止默认双 project 触发全量 build 与双倍超时）；
   - 一轮失败即停，先修契约/单测，严禁连续多轮全量 build + e2e 碰运气；
   - 会话探索预算快触顶先交结构化快照，不无声起 3 分钟以上长跑；
   - **派单自带明确边界**：写清本批单一目标、精确文件路径与定向单测/E2E 范围，不让接单方满仓盲扫或跑全量测试。

4. **PR 合并节奏、防轮询与后台空转自停纪律**（`token-cost-and-pr-merge-pacing` §1–§3）
   - 批量 PR 给足等待窗口或仅做一轮快扫，合完已绿 required CI 即停；非 required 检查不挡合；
   - 杜绝空转轮询，改用事件触发或 20–60 分钟粗粒度定时任务；纯 FYI 给其他 Bot 用低优先级（不唤醒空闲 Bot）；
   - **硬停损**：同一错误/门禁因同一原因连续打回 **2 次**即停并汇报；后台无新进展最多纠偏 **1 次**即叫停；阶段性定时任务必须自带明确结束条件，达成即自停/自删；禁止新开高频定时巡检去盯空转。

5. **共享电脑轻量 Worktree 与资产去重纪律**（`worktree-lightweight-assets`）
   - **单主仓原则**：只维护一个完整主仓，严禁重复 `git clone` 或拷贝 GB 级大资产；
   - 用 `git worktree add --no-checkout` + sparse-checkout 跳过大资产，`node_modules` 走软链不重复 `npm install`；
   - 不保留 `dist/`，任务结束/PR 合入后立即 `git worktree remove` 并 `prune`。

6. **本机 Grok Build 开工口令与 Git 安全纪律**（公共记忆）
   - 只用本机 Agent 不用 Cloud Agent；所有代码/文档改动须开 PR，合并仅由 Armstrong 本人做；
   - 口令开头必写「推荐模型 + 思考强度 + 理由」（L1 Composer 2.5 / L2 Grok 4.7 Medium / L3 High / L4 XHigh）；
   - 可粘贴正文必带**目录规则**（先看 `git worktree list`、独立目录改、开工/提交/推送前核对目录/分支/HEAD、严禁 reset/clean/stash）与**三句停损**（同门禁打回两次停、探索达上限原对话继续、只搜本刀目录）。

7. **产出入仓、分工分界与阶段沉淀纪律**（公共记忆 & `after-phase-skill-distill`）
   - **产出入仓**：所有有价值 Bot 产出（调研/盘点/方案/脚本/代码；Canvas 须转 `.md`）最终须经 Grokie 纳入 `Ihiro-PetGarden001` 走 PR；
   - **分工分界**：三位 Fixie 负责 Web 端（`/?product=1`）模拟测试/批量修 bug/纯代码单测与 `.bundle`；本机 Grok Build 负责真 macOS Electron/原生能力/push & 开 PR/大型跨模块主线；
   - **治理口径**：Grokie 为第一联系窗口；给待拍板选项必标推荐项；首包聚焦 Mac 宽屏（窄屏延后二期）、不顾虑老用户兼容；阶段收口后评估沉淀可复用共享技能（`after-phase-skill-distill`）。

---

## 三、2026-12-20 10:00 至今的违规与浪费实查证据

### 1. 执行较好的部分（客观说明）
- `/workspace/next-batch-bundles/` 现场干净，仅保留 2 个 2026-12-21 20:12 产出的未合入活跃包（`feat-t70-user-set-desk-start-anchor.bundle`、`fix-marketing-site-en-copy-and-brand-case.bundle`）。
- 定向抽查 Grokie 与三位 Fixie 的近两日记录，**未发现**「Grokie 重复全量重读下游整套大图」或「全员重复扫共享磁盘」的明确违规证据；多数测试回报已按单点看图 + 精选 1–2 张代表图执行，且 E2E 派单与执行普遍带上了 `--project=chromium`。

### 2. 查到的 5 类具体违规与高消耗浪费证据

#### （1）违反「合入即清」与「单主仓原则」：已合分支未删 + 只读任务新拷 3 份 1.3 GB 整仓副本
- **已合入本地分支未清**：`/workspace/samatia-develop` 现有 **62 条本地分支**，其中 **29 条已合入 `origin/develop`** 仍未删除（含 2026-12-21 当天已合的 `fix/f144-reflection-duration-and-toast-overlap`、`fix/f150-inner-mirror-weekly-footer-overlap`、`feat/local-ai-paid-entitlement-gate`、`feat/reflection-companion-shipping` 等）。
- **只读盘点/审计违反单主仓原则，2026-12-20 以来新复制 3 个 1.3 GB 源码目录**：
  - `/workspace/remote-layer-audit/focus-tiger`：**1,245 MB**（2026-12-20 12:36）
  - `/workspace/feature-inventory-refresh/src`：**1,249 MB**（2026-12-21 12:18）
  - `/workspace/uncommitted-outputs-2026-12-21/audit-src`：**1,248 MB**（2026-12-21 20:12）
  - 另 12-19 遗留的 15 个 1.1–2.4 GB 旧目录（合计约 26 GB）、`/workspace/branch-bundles/` 下 2 个已合入旧包（`samatia-5173-hidden-display.bundle`、`samatia-5173-seven-branches.bundle`）及 `/workspace/wt-yin-lip-sync-k2` 残骸目录（12-21 00:16）均未清理。
- **截图与临时目录持续堆积**：`/workspace` 顶层已累积 **297 个目录**，仅 12-20 10:00 至今就新增/写入 **58 个**目录，大量测试完的 `*-shots` 目录未按 `pending-manual-test-simulate` 铁律 1 清理。

#### （2）违反「重型模拟测试铁律 3（单批 4–6 张图）」与「失败即停」：单批读图高达 19–57 张、连续 4 轮试跑
- **单批截图严重超标**（多模态看图直接推高三位修复 Bot 的 63% 用量）：
  - `/workspace/gro42-overlap-crops`：**57 张 PNG**（15 MB，12-21 12:12）
  - `/workspace/marketing-b1-shots`：**35 张 PNG**（7.7 MB，12-20 14:53）
  - `/workspace/fix102-p2-batch-c-shots`：**29 张 PNG**（6.1 MB，12-21 15:27，Fixie-丙）
  - `/workspace/p2-batch-e-shots`：**29 张 PNG**（12 MB，12-21 15:46，Fixie-乙）
  - `/workspace/p2-batch-d-shots`：**28 张 PNG**（12 MB，12-21 15:36，Fixie-乙）
  - `/workspace/p2-batch-g-shots`：**19 张 PNG**（7.2 MB，12-21 15:48，Fixie-甲）
- **连续 4 轮试跑重试**：`/workspace/wave2-prepush-shots/`（12-21 16:10–16:13）留有 `attempt1`、`attempt2`、`attempt3`、`attempt4-final` 四轮产物（共 **24 张 PNG**，11 MB），超出「一轮失败即停 / 最多纠偏 1 次」原则。

#### （3）打包前漏跑仓库级轻量 PR 门禁，引发至少 5 起「推上 CI 报错 → 跨 Bot 返工 → Mac 二次推送」
Fixie 出 `.bundle` 前往往只跑自己改的单一单测与 `docs:check`，漏跑仓库级秒级门禁，导致推上 GitHub 后才被 CI 拦下、反复返工：
1. **PR #2318**（12-20）：推上后 `test:pr-smoke` 因 `check-test-weakening` 失败。
2. **PR #2348**（12-21 09:46）：推上后 `planAOption1SupportMergedLocale.test.js` 删 1 条断言触发 `check-test-weakening`，派 Fixie-乙返工。
3. **PR #2363**（12-21）：推上后连续 **2 轮**返工——12:18 先派 Fixie-乙补 `CustomRitualsLibraryPanelUI.test.js` 断言净减 1；推上后 16:33 又被 `jaCopyGuards.js` 白名单 + `b1-architecture-gate-baseline` 拦下，再派 Fixie-丙返工（`2d58def45`）。
4. **`fix-marketing-site-en-copy-and-brand-case`**（12-21 20:12）：触发 `samatiaUserFacingResidualScan.test.js` 失败，Fixie-丙二轮续修出包。
5. **`feat/t70-user-set-desk-start-anchor`**（CI job `156745150168`，12-21 20:11）：推上后 `glassGrowthOverlayCardRegistry.test.js:40` 失败，派 Fixie-乙返工。

#### （4）大体积二进制资产返工未 Squash，导致单个 `.bundle` 膨胀至 56.4 MB
- 2026-12-21 16:44（Fixie-甲），`starRingJuggling` 精灵帧任务在已有 PNG 提交上直接追加第二版 commit，未压平历史，使单个 `.bundle` 达 **56.4 MB**（同时携带两版 PNG blob）。

#### （5）高密度微 PR 流水线带来的结构性 Token 消耗
- 仅 12-20（38 个）与 12-21（43 个）两天就合并了 **81 个 PR**（12-20 10:00 至今共 93 个提交入 `develop`）。大量极小 UI 样式/文案/单行修补各自走完一整套「Grokie 派单 → Fixie 冷启动建环境 → 浏览器截图看图 → 写文档 → 出包 → Grokie 汇总 → 本机 push → CI → 合并」，放大了占 83% 用量的主链路固定开销。

---

## 四、尚未覆盖的纪律盲区与建议新增纪律

以下 4 条为现有共享技能与规范文档尚未覆盖（或仅有软提醒无硬约束）、且有明确近期证据支撑的新纪律建议：

1. **【强烈推荐 · 优先采纳】打包前「本地轻量 PR 门禁预检」铁律**
   - **补齐盲区**：现行规则强调「定向跑单测、不跑全量测试」，但未规定出 `.bundle` 前必须过哪些秒级仓库门禁，直接导致 12-20 ~ 12-21 至少 5 起推上 GitHub 后才发现 CI 失败的跨 Bot 返工。
   - **落地要求**：在仓库中固化一条秒级预检命令（如 `npm run check:bundle-prepush`，涵盖 `check-test-weakening`、`jaCopyGuards`、`b1-architecture-gate-baseline`、`samatiaUserFacingResidualScan`、`assemble-tasks --guard` 等轻量静态/契约门禁）。三位 Fixie 出 `.bundle` 前必须跑绿；未过严禁交给 Grokie 汇总推送。

2. **【强烈推荐 · 优先采纳】单轮模拟测试「读图硬上限 ≤ 8 张 + 完测即清临时图」纪律**
   - **补齐盲区**：现行铁律 3 仅建议 4–6 张图，但无硬上限与强制清理检查，导致单批出现 19–57 张 PNG 且留存满盘，直接推高修复 Bot 多模态输入 Token（占总用量 63%）。
   - **落地要求**：单次模拟测试脚本落盘且被 Bot `Read` 的截图**硬上限 ≤ 8 张**（超过须拆批或仅截异常帧，禁止批量截 20–50 张后全量看图）；临时截图统一落 `/workspace/_tmp-shots/<task>/`，写完四维结论后除非需留档对照，否则当轮自动删除，仅保留 1–2 张关键代表图。

3. **【推荐】同模块/同页面微改动「合并主题包」纪律**
   - **补齐盲区**：现行「同批合测」只针对小页面改完与走查合并，未约束把同页面/同主题的多条 1–20 行小修合并为 1 个主题 `.bundle` / PR。
   - **落地要求**：Grokie 派单时，对同一页面或同一主题的非阻塞微小 UI/文案/断言修补，优先打包成 1 个主题任务由 1 位 Fixie 在同一分支与同一次浏览器走查中一起出 1 个 `.bundle`，减少 81 PR / 2 天级别的碎片化冷启动开销。

4. **【推荐】只读审计禁拷整仓 + 大二进制资产出包前 Squash + 「合入即清」补本地分支清理**
   - **补齐盲区**：`worktree-lightweight-assets` 仅约束开发 worktree，未明确禁止只读盘点/审计拷贝整份源码；也未约束 PNG 等大资产返工出包前压平历史；「合入即清」执行中漏掉了清理已合本地分支。
   - **落地要求**：① 任何只读审计/盘点严禁拷贝整仓到 `/workspace/<task>/`，一律直接读 `/workspace/samatia-develop` 或 `git show origin/develop:...`；② 涉及图片/音频等大二进制资产返工时，出 `.bundle` 前必须 squash 为单提交；③ 每次「合入即清」同步执行删除 `/workspace/samatia-develop` 中已合入 `origin/develop` 的本地旧分支。
