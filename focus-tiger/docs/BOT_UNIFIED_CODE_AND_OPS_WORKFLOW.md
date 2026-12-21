# 全员 Bot 代码修改统一归口与 Mac 本机运维单次执行规范

- **生效日期**：2026-12-20
- **拍板人**：Armstrong He
- **适用范围**：全部 9 位 Bot（Grokie、Fixie-修复甲/乙/丙、Checkerie、Coordie、Ledgie、Clerkie、Audie）
- **对应共享技能**：`reduce-local-approval-prompts`

---

## 一、背景与起因

2026-12-20 用量复盘中发现，非修复专职 Bot（如 PR 范围核对员）在承接审计后的代码修复与上线任务时，绕开了「三位修复 Bot 攒 `.bundle` → Grokie 汇总本机口令批量推送」的统一流水线，单兵写代码、单件拷 `.bundle` 上 Mac 推送，并在 Mac 上执行 Cloudflare KV / Worker 部署时因参数与稀疏检出目录遗漏出现多轮重试，导致：
1. 与并行修复线在共享配置/测试文件（如 `focus-tiger/cloud/package.json`）上产生合并冲突；
2. 每次单件推送都单独触发 Mac 本机 `pre-push` 冒烟，增加本机弹窗与等待耗时；
3. 边试边改带来不必要的额外用量与人工点确认次数。

为统一到最合理、最高效、最低成本的工作流，特制定以下两条全员强制执行的通用规范。

---

## 二、规范正文

### 规范 1：所有代码修改统一归口与零冲突攒包
1. **统一入口与并行开发**：凡涉及产品代码修改，一律交由 **Grokie** 统筹分流给 **三位修复 Bot（Fixie-修复甲 / 乙 / 丙）** 在共享 Linux 电脑上并行修改、各自跑定向单测与校验，产出**零冲突 `.bundle`**。
2. **批量推送与开 PR**：由 **Grokie** 将各条线的 `.bundle` 汇总成**一条本机 Grok Build 口令**，由 Armstrong 本机一次性批量 `git push` 并 `gh pr create`，最终由 Armstrong 本人在 GitHub 合并。
3. **专职 Bot 边界**：除三位修复 Bot 外，其他专职 Bot（Checkerie、Ledgie、Clerkie、Audie、Coordie 等）保持本职（核对、审计、拆解改造范围与验收标准、账本/治理/巡检/文档），**不私自单兵写产品代码、不单独拷 `.bundle` 上 Armstrong 的 Mac 执行 `git push` 或开 PR**。

### 规范 2：Mac 本机登录态运维操作「共享电脑先静检 + 单次合成执行」
1. **适用场景**：凡是必须依赖 Armstrong Mac 本机登录态/凭据的线上运维操作（如 Cloudflare `wrangler` 写 KV、部署 Worker、本机原生环境操作等）。
2. **强制前置静检（在共享 Linux 电脑完成）**：在向 Mac 发出任何执行命令或本机口令前，必须先在共享 Linux 电脑上把以下四项全部静态核对完毕：
   - **完整命令参数与目标环境**：例如存在 `id` 与 `preview_id` 双绑定时，预先确认并写明 `--preview false` 等明确指向生产环境的标志；
   - **全部跨目录构建依赖**：使用 sparse-checkout / 临时 worktree 时，静态检查所有跨目录 `import`（如 `focus-tiger/cloud` 引用 `focus-tiger/content`），确保一个不漏；
   - **精确键名、导出结构与回滚/兜底校验**：先读源码确认真实导出名与接口字段，严禁靠猜字段在线上反复试错；
   - **上线后复测脚本**：把 `curl` 或接口校验逻辑先核对准确，确保上线后一轮验证通过。
3. **单次合成执行**：静检全部无误后，合成为**一条自包含命令或一条本机 Grok Build 口令**一次跑完，严禁在 Armstrong 的 Mac 上边试边改、反复弹窗重试。

---

## 三、执行与沉淀
- 已同步更新全员共享技能：`reduce-local-approval-prompts`。
- 建议入库目标路径：`focus-tiger/docs/BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md`（交由 Grokie 纳入产品仓库 `Ihiro-PetGarden001` 规范文档 PR，由 Armstrong 合并）。

---

## 四、多 Bot 协作与共享环境 4 条降本提效补充规范（2026-12-20 同步拍板）

对应共享技能：`token-cost-and-pr-merge-pacing` §5。

1. **截图「单点看图 + 精选回传」**：同一批高清整页截图由执行测试的环节一次性看完并给出完整四维结论；上游主对话与统筹 Bot 不重复全量重读同一批原图，仅在存在异常或需要向用户展示前后对比时精选 1–2 张关键对比图。
2. **共享电脑 `/workspace` 与活跃 `.bundle` 目录「合入即清」**：PR 合入 `develop` 后，在同一次收尾中同步清理已合入的 `.bundle`、旧本地分支与遗留的 `wt-*` 目录，保持 `/workspace/next-batch-bundles/` 仅留真正待推的活跃包，杜绝后续盘点反复扫历史残骸。
3. **共享磁盘盘点「单人扫盘 + 定点补漏」**：凡在共享 Linux 电脑上可直接读取的文件、分支与 `.bundle`，由 1 位 Bot 一次性扫完出总表；仅对「仅存于某个 Bot 对话里、尚未落盘」的少量内容定点找该 Bot 补导，不再全员各自扫一遍再两轮接力。
4. **派单前「10 秒前置事实快检」+ 同站点小页面「一次脚本合测」**：统筹派单前先快速核对关键前置事实（如目标按钮/链接/接口字段是否真实存在），避免下游带着过时假设白绕弯；对同一批小页面的改动与体验走查尽量在同一次测试脚本里合并跑完，不必拆成两个 Bot 建两次环境、启两次浏览器跑两遍。

---

## 五、出包门禁、读图上限与攒包清理 4 条新增硬纪律（2026-12-21 拍板）

对应共享技能：`token-cost-and-pr-merge-pacing` §6。背景与证据见 [`audit/bot-workflow-discipline-and-token-audit-2026-12-21.md`](./audit/bot-workflow-discipline-and-token-audit-2026-12-21.md)。

1. **出包前强制跑仓库级轻量 PR 门禁预检**：任何 `.bundle` 出包或交付推送前，必须在 `focus-tiger/` 跑 `npm run check:bundle-prepush`（可加 `-- --base <ref>` 透传给 test-weakening）。该命令串行执行 `check:test-weakening`、`docs:check`、`tasks:check`（已含任务文档守卫）、`audit:b1-architecture-gate`、`check:z-index`，以及定向契约单测 `src/locales/jaCopyGuards.test.js`、`src/core/samatiaUserFacingResidualScan.test.js`、`src/core/glassGrowthOverlayCardRegistry.test.js`，不起 Playwright / 浏览器。**未全绿严禁导出 `.bundle` 或交付推送**，先修复失败项再重跑。
2. **单轮模拟测试读图硬上限 ≤ 8 张**：单次模拟测试落盘并被读取的截图不超过 8 张；超出须拆批，或只截异常帧，禁止一次截 20–50 张后全量看图。临时截图统一落 `/workspace/_tmp-shots/<task>/`，写完四维结论后立即清理，仅保留 1–2 张关键代表图（需留档对照的除外）。
3. **同页面/同模块 1–20 行非阻塞小修合并主题包**：Grokie 派单时，对同一页面或同一模块的非阻塞微小 UI / 文案 / 断言修补，优先合并为 1 个主题任务，由 1 位修复 Bot 在同一分支、同一次走查中产出 1 个 `.bundle` / 1 个 PR，减少碎片化冷启动开销。
4. **只读审计禁拷整仓 + 大二进制资产出包前 squash + 「合入即清」补删本地分支**：
   - 只读审计 / 盘点严禁把整仓源码拷到 `/workspace/<task>/`，一律直接读 `/workspace/samatia-develop` 或用 `git show origin/develop:<path>`；
   - 涉及图片 / 音频等大二进制资产的返工，出 `.bundle` 前必须 squash 为单提交；
   - 每次「合入即清」同步删除 `/workspace/samatia-develop` 中已合入 `origin/develop` 的本地旧分支。
