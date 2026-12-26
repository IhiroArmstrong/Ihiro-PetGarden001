---
ledger: 清单 #13 · 5 格转化漏斗第 3–4 格 opt-in 上报扩展
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/funnel-steps-3-4-opt-in-events

状态：**跟进中**（未标已验）。基线 `origin/develop` `b4436cb47`。未改 `ISSUE_LEDGER.md` 已有行。

## 改动

- `src/core/monetizationIntentFunnel.js`：`MONETIZATION_FUNNEL_EVENTS` 新增 `app_first_launch`、`first_practice_complete`、`local_ai_trial_used`、`local_ai_trial_exhausted`；新增 `MONETIZATION_FUNNEL_MILESTONE_EVENTS`，这四个里程碑事件只允许裸 count key（不带 track / layout），记录时 track / source / layout 一律置空，零 PII。
- 幂等辅助：`recordAppFirstLaunchOnce`、`recordFirstPracticeCompleteOnce`、`recordLocalAiTrialExhaustedOnce`（按已存计数去重，每台设备只记一次）；`recordLocalAiTrialUsed`（匿名计数，上限 3）。均走共享单例 store，沿用既有 `afterRecord` 上传钩子。
- `src/core/monetizationFunnelUpload.js`：事件名白名单由 `MONETIZATION_FUNNEL_EVENTS` 派生，自动纳入新事件；上传前对里程碑事件剥掉 track / source / layout。未同意（Privacy 漏斗 opt-in 默认关）时仍不构造载荷、不发网。
- `cloud/src/lib/monetizationFunnelKv.ts`：`FUNNEL_EVENT_NAMES` 同步四个新事件；新增 `FUNNEL_MILESTONE_EVENT_NAMES`，里程碑只接受裸 count key。
- `cloud/src/routes/monetizationFunnelIngest.ts`：事件白名单改为直接取自 `FUNNEL_EVENT_NAMES`，前后端不再各维护一份；里程碑事件入库时 track / source / layout 置空。相对导入补 `.ts` 后缀，便于 Node 24 直接加载该路由做单测。
- 单测：`src/core/monetizationFunnelSteps34.test.js`（含前后端事件名一致性断言）、`cloud/src/routes/monetizationFunnelIngest.test.ts`、`cloud/src/lib/monetizationFunnelKv.test.ts`。

## 未做

- 本刀只补事件、计数与白名单能力，未把辅助方法接到启动、首次练习完成、本地 AI 试用的实际调用点（避免触碰并行线文件）。
- 未部署 Worker。
