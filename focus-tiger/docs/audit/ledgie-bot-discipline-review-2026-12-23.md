# 全体 Bot 工作流程纪律审查（2026-12-23 20:37 北京时间）

例行审查结果。只读，未改代码、共享技能或他人例行任务。

## 用量简报

- 每周用量额度已用 100%。其中 Grok Bot 占 96.1%。额度在 12 月 25 日周五 20:43（北京时间）重置。
- 额外用量余额 $49.98。本周期已有一部分用量走了额外用量。
- 本周（12 月 18 日至 23 日，UTC）各 Bot 占比：Fixie-修复甲 28%，Fixie-修复乙 24%，Fixie-修复丙 21%，Grokie 17%（与 Armstrong 的聊天 9%、Bot 间 6%、例行任务 2%），Ledgie-账本盯盘员 3%，Clerkie-治理文员 2%，Checkerie-PR 范围核对员 2%，Coordie-协调员&总管 2%，Audie-队列巡检员-日历 1%。
- 例行任务占比很小：单项最高约 1%，非例行任务占 98%。三位修复 Bot 仍是用量主体。

## 核查结果：有违规

1. 已合入但未清理的本地旧分支：47 个。
   - `/workspace/samatia-develop` 里，`git branch --merged origin/develop` 显示 0，是因为合入方式是 squash，分支尖端不是 develop 的祖先，不能据此认为已清干净。
   - 按 GitHub 已合入 PR 的分支名核对：12 月 21 日以来合入、本地仍在的同名分支 39 个。其中 18 个是 12 月 21 日 21:17（北京时间）那次清理之后才合入的，例如 #2417–#2423、#2439–#2445、#2563、#2567。另外 21 个在那次清理前已合入，清理后仍留着，例如 #2363、#2371–#2375、#2380–#2394。
   - 更早合入、至今仍在的还有 8 个：`docs/archive-8bot-outputs-2026-12-20`（#2328）、`docs/custom-rituals-p0-audit`（#2100）、`feat/yin-lip-sync-3frame-speech-wiring`（#2344）、`fix/5173-practice-days-upload`（#2095）、`fix/en-ja-locale-chinese-dates`（#2098）、`fix/pr2301-orientation-proxy-wiring`（#2307）、`fix/wide-esc-and-lantern-overlap`（#2297）、`feat/topbar-help-why-samatia-entry`（#2157）。
   - 违反「合入即清」：应同步删除已合入 `origin/develop` 的本地旧分支。

2. 出包前漏跑门禁、推上 CI 后返工：1 例明确。
   - PR #2436 `test/desktop-l1-capability-and-confide-log-guard`：12 月 22 日 15:06（北京时间）首次 PR smoke 失败，失败步骤是 Test-weakening check。随后提交说明为 “drop t.skip from confide log read-only-dir edge for test-weakening gate”，15:52 复跑通过，16:39 合入。
   - 12 月 22 日以来另有 23 次 PR smoke 失败，其中 19 次停在 Logic smoke，2 次停在 Cloud unit tests，1 次停在 Browser smoke。这些不在预检门禁覆盖范围内，不能据此认定漏跑预检。12 月 22 日 23:52（北京时间）同一时刻多条无关分支一起停在 Logic smoke，更像共同的检查失败。

3. 整仓大副本：没有新增。超过 500 MB 的副本仍是 12 月 19 日留下的 `/workspace/pr2136-test`（1.5 GB）和 `/workspace/pg-check-clone`（1.1 GB）。

4. `.bundle`：没有大二进制膨胀。近期包都只有几 KB 到十几 KB。
   - `/workspace/next-batch-bundles/` 现有 5 个包。其中 3 个已经开了 PR、尚未合入：`feat-positioning-mindful-living-copy` 对应 #2572，`feat-your-focus-blurb-and-journey-notes` 对应 #2573，`fix-journey-minute-wording-and-daily-card` 对应 #2574。另外 2 个还没看到对应 PR：`fix-otp-numeric-code-leading-zero`、`fix-reflection-invite-start-model`。
   - 已合入的旧包还留着一个：`/workspace/branch-bundles/docs-custom-rituals-p0-audit.bundle`（#2100）。`/workspace/bundle-zips/` 里还有一份 `feat-your-focus-blurb-and-journey-notes` 的重复副本。体积都很小。

5. 截图：`/workspace/_tmp-shots` 下两个子目录各留 2 张，符合完测后只留 1–2 张代表图。没有发现单批模拟测试超过 8 张。`/workspace/lipsync-audit` 在 12 月 22 日留有 13 张口型素材对照图，不记为模拟测试超标。

6. 微 PR 碎片化：最近两天没有看到同一页面或同一模块的 1–20 行小修被拆成多个微 PR。

## 频率递减

当前仍是阶段 1（2026-12-21 至 2027-01-04），每 2 天一次。这次有明显违规，建议维持每 2 天一次，暂不降为每周一次。

## 同步 Grokie

Armstrong 于 2026-12-21 要求违规与浪费的实查结果一起通知 Grokie。本次需改善：合入后清掉共享主仓里已合入的本地旧分支（现有 47 个）；出包前把 Test-weakening 这类预检跑绿，避免再出现 #2436 这种推上 CI 后返工。

## 2026-12-24 01:38 拍板（方案 A）

Armstrong 同意采用方案 A 强制执行「合入即清」：
1. 在 `check:bundle-prepush`（或共享主仓本地 git 钩子）里增加纯本地硬上限检查：除 `develop` 和当前挂载 `wt-*` 工作目录的活跃分支外，共享主仓闲置本地分支超过阈值（建议 5 个）即报错拦截、禁止出包。
2. 将「PR 合入后拉最新 `origin/develop` → 按已合入 PR 分支名批量 `git branch -D` 并清理对应 `.bundle`」固定进 Grokie 的合入收尾步骤，避免依赖 `git branch --merged`（squash 合入下会误报为 0）。
3. 先清理当前存量已合入的 47 个本地旧分支，再补上门禁。已于 2026-12-24 01:38 交 Grokie 安排执行。

## 2026-12-24 01:49 拍板（5 条工作流程硬门禁一揽子落地）

Armstrong 同意把最容易失效、最费额度的 5 条 Bot 工作流程纪律全部做成机器硬门禁，交 Grokie 统筹落地：
1. **统一出包入口 `bundle:pack` + 回执核验**：废掉手敲 `git bundle create`，统一走 `bundle:pack`；先跑绿 `check:bundle-prepush` 才生成 `.bundle` 与带提交 SHA 的 `.gate.json` 回执；Grokie 推 Mac 前自动核对回执与 `.bundle` HEAD SHA，缺失或不匹配直接拒收。
2. **共享主仓闲置本地分支硬上限**（已由 Fixie-修复丙 完成 `feat/bundle-prepush-idle-branch-cap`，HEAD `6e5172e0b699`，待推）。
3. **大资产返工 Squash + 并行包零冲突预检**（并入 `bundle:pack`）：自动比对 `/workspace/next-batch-bundles/` 现有活跃包改动文件，撞文件直接报错；`.bundle` 超过体积阈值（如 5 MB）且提交数 > 1 时拦截要求先 squash。
4. **模拟测试截图残留与数量硬控**（并入 `bundle:pack` / `check:bundle-prepush` + 公共截图助手）：扫 `/workspace/_tmp-shots/`，任意子目录残留超过 2 张图即拦截；公共截图封装单轮满 8 张硬停。
5. **本地 E2E 默认单项目 `chromium`**：将 `test:e2e:changed` 等本地脚本默认改为只跑 `chromium`，将 `local-acceptance` 拆成显式单独命令，避免少敲参数触发双 project 全量 build。
