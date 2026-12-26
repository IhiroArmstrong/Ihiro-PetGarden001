# 全体 Bot 工作流程纪律与用量审查（2026-12-25 21:56 北京时间）

只读核查，未改代码、分支、工作目录或他人例行任务。核对基准：`origin/develop` `7d11c3b1d`（2026-12-25 21:01 北京时间）。

## 一、用量简报
- 计划：Ultra。每周用量额度已用 1.4%（与计划内其他应用共享，其中 Grok Bot 占 1.4%），下次重置时间为 2027 年 1 月 1 日周五 20:43（北京时间）。
- 额外用量余额：$0。
- 本周至今（12 月 25 日重置后，UTC）各 Bot 占比：Fixie-修复丙 59%，Grokie 14%（其中定时任务「批量盯绿合入 #2588 及 #2574/#2586-#2595 并合入即清」占 6%，约每周 403 次；非例行任务 8%），Fixie-修复甲 10%，Fixie-修复乙 7%，Coordie-协调员&总管 6%，Clerkie-治理文员 3%，Ledgie-账本盯盘员 1%。
- 近 7 天（12 月 18 日至 25 日，UTC，含部分额外用量）各 Bot 占比：Fixie-修复甲 27%，Fixie-修复乙 24%，Fixie-修复丙 21%，Grokie 17%（非例行任务 15%，例行任务合计约 2%），Ledgie 3%，Clerkie 3%，Checkerie 2%，Coordie 2%，Audie 1%。

## 二、硬门禁落地与核查结果

### 已落地并明显改善的项
1. 5 条硬门禁已于今天 21:00–21:01（北京时间）合入 `origin/develop`（PR #2594、PR #2595）。
2. 「合入即清」大幅改善：`/workspace/samatia-develop` 现仅 10 个非 `develop` 本地分支，0 个已合入旧分支残留；`/workspace/branch-bundles/` 已清空。
3. 截图合规：`/workspace/_tmp-shots/` 下两个子目录各仅留 2 张代表图。
4. `.bundle` 体积健康（1 KB–24 KB），无大资产未 squash 膨胀；无新增 >500 MB 整仓拷贝。

### 最新查出的 3 处违规 / 隐患
1. **硬门禁合入后新出的 3 个 `.bundle` 仍缺 `.gate.json` 回执**：
   - `#2594` 于 21:00 合入后，`/workspace/next-batch-bundles/` 在 21:12–21:52 新产出的 3 个包（`feat-marketing-site-western-mac-p0.bundle`、`fix-2592-smoke-followup.bundle`、`feat-t119-share-site-backlink.bundle`）及早先待推的 6 个包，共 9 个 `.bundle` 全部没有配对的 `.gate.json` 回执。
   - 根因之一是 `/workspace/samatia-develop` 本地 `develop` 分支仍停在 `85090645a`（落后 `origin/develop` 75 个提交），部分修复 Bot 仍在旧基线或手敲 `git bundle create`。需同步主仓 `develop` 并由 Grokie 在攒包前强制跑 `npm run bundle:verify`。
2. **两个在途工作目录残留 1.28 GB `dist/` 构建产物**：
   - `/workspace/wt-fix-2590-smoke/focus-tiger/dist`（1,287 MB）与 `/workspace/wt-fix-2593-smoke/focus-tiger/dist`（1,287 MB）合计 2.57 GB，违反 `worktree-lightweight-assets` 验完即删 `dist/` 纪律。
3. **4 个在途 PR（#2589/#2590/#2592/#2593）推上 CI 后触发 smoke 返工**：
   - 均为 21:00 硬门禁合入前出包，现场已开 3 个 smoke 修复工作目录和 1 个补丁包，推高了重置后 Fixie-修复丙 的用量占比（59%）。

### 附带小项
- `/workspace/bundle-zips/` 仍留 12 月 23 日已合入的 `feat-your-focus-blurb-and-journey-notes` 副本（24 KB）。
- Grokie 批次盯绿定时任务目前占重置后总用量 6%，本批 4 个在途 PR 合完后应及时自动暂停。
- 维持每 2 天一次审查频率（阶段 1，至 2027-01-04）。

## 2026-12-25 22:05 Armstrong 拍板（方案 A：补 2 条轻门禁）

Armstrong 认可方案 A，在现有 `bundle:pack` / `check:bundle-prepush` 中补充 2 条轻门禁，其余暂不加码，观察接下来两轮（4 天）审查效果：
1. **`dist/` 残留拦截**：出包前检查当前工作目录及 `/workspace/wt-*/focus-tiger/dist`，存在残留 `dist/` 即报错拦截要求先删。
2. **代码改动包强制跑绿 `npm run test:smoke` 再发回执**：凡改动触及 `src/`、`desktop/` 或 `cloud/`（纯文档改动自动跳过），`bundle:pack` 自动执行不开浏览器的本地逻辑单测 `test:smoke`，通过后才产出 `.bundle` 与 `.gate.json` 回执。

已于 2026-12-25 22:05 交 Grokie 安排落地。
