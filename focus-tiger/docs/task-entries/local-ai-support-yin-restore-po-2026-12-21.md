---
id: local-ai-support-yin-restore-po-2026-12-21
kind: feature
status: Brief 已写（PO 2026-12-21 拍板）· 刀 1 / 刀 2 并行实现
updated: 2026-12-21
---

PO Armstrong 于 2026-12-21 02:15 UTC+8 正式书面拍板：① 按 4 层综合安全策略正式放开 Thought Drop 第 3 层 Local AI 自动回复（取代 Route X 的不生成口径）；② 同步恢复 Support Yin 的 Pro 订阅收费与 Local AI Companion Lifetime Add-on 加收费（取代 Plan A PR #1776 暂停售卖）。4 层策略：保留 4 道前置硬闸门（`safety_redirect`、`aggression_toward_others`、向量语义危机检测、`safetyGenerateLatch`）仅放行第 3 层 `FALLBACK`；强化 `l2Sanitize.js` 医疗/用药/心理治疗/专业身份拦截并自动回退；卡内常驻温和非医疗提示 + 默认开启的用户开关；`l2Persona.js` 1–2 句紧扣输入、不说教。收费恢复：Pro 卡 + Companion Lifetime Add-on 卡（含 `MembershipUnlockUI` 推荐位）+ 正式销售文案 + Worker 结账端点默认开放，合并后本机 `wrangler deploy` 与 410 解除探活。刀 3（本片）纯新建文档。暂缓：「Yin 动嘴时下巴与肩膀界线微变」留待后续讨论。见 [`task-local-ai-support-yin-restore-po-2026-12-21.md`](../task-briefs/task-local-ai-support-yin-restore-po-2026-12-21.md)。
