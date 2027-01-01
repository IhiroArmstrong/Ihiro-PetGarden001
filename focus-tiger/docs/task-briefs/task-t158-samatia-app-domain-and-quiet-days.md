# T158 · 全站 `samatia.app` 域名收口、Today 零分钟柔和文案与 Favicon Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-30` – `2026-12-30`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t158-samatia-app-domain-and-quiet-days.md`
> **关联 Epic**：`待核对（官网与品牌收口线）`

---

## 1. 目标

将官网、分享页与下载落地页域名统一收口至 `samatia.app`，优化 Today 卡片零分钟为温和 `quiet days` 并补齐 Favicon。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `5dc628d18`（2026-12-30）：feat(t158): use gentle Today copy for zero minutes and add favicon (#2962)
- `05c3ba872`（2026-12-30）：feat(t158): unify public site, share and download-facing links on samatia.app; Today card says quiet days (#2955)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/cloud/scripts/check-worker-deploy-preflight.mjs`
- `focus-tiger/cloud/src/lib/corsPublicShare.test.ts`
- `focus-tiger/cloud/src/lib/siteAnalytics.ts`
- `focus-tiger/desktop/portfolioPdf/portfolioPdf.test.js`
- `focus-tiger/desktop/portfolioPdf/portfolioPdfHtml.js`
- `focus-tiger/docs/issue-entries/feat-t158-samatia-app-domain-and-quiet-days.md`
- `focus-tiger/docs/issue-entries/feat-t158-today-zero-min-gentle-blank-and-favicon.md`
- `focus-tiger/index.html`
- `focus-tiger/src/core/communityLink.js`
- `focus-tiger/src/core/communityLink.test.js`
- `focus-tiger/src/core/customRitual/customRitualShareClient.js`
- `focus-tiger/src/core/customRitual/customRitualShareClient.test.js`
- `focus-tiger/src/core/customRitual/customRitualShareReceive.js`
- `focus-tiger/src/core/customRitual/customRitualShareSiteBacklink.js`
- `focus-tiger/src/core/customRitual/customRitualShareSiteBacklink.test.js`
- `focus-tiger/src/core/focusCircleInviteCopy.js`
- `focus-tiger/src/core/growthPortfolio/growthPortfolioPngExport.js`
- `focus-tiger/src/core/growthPortfolio/growthPortfolioPngExport.test.js`
- `focus-tiger/src/core/menuReachabilityContract.js`
- `focus-tiger/src/core/quietWisdomCards/quietWisdomCardRenderer.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
