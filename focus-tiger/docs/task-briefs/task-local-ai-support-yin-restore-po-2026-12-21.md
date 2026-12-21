# Task Brief · Local AI 第 3 层与 Support Yin 收费恢复（PO 2026-12-21 拍板）

> **状态（2026-12-21）**：**PO 已书面拍板**；本文件是口径锁。  
> **本 PR（刀 3）**：**A 类 · 纯文档**。只新建本 Brief、1 篇 `task-entries` 片与 1 篇 `tracker-entries` 片；不改任何已有代码、已有文档或共享汇总表（`TASKS.md`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`main.js` 零改动）。  
> **刀 1（代码 · 修复甲）**：分支 `feat/reopen-local-ai-layer3-thought-drop` — Thought Drop 第 3 层 Local AI 自动回复 + 4 层综合安全策略。  
> **刀 2（代码 · 修复乙）**：分支 `feat/restore-support-yin-pro-and-local-ai-addon` — Support Yin 前端收费卡与 `focus-tiger/cloud` Worker 结账恢复。  
> **分支（本刀）**：`docs/brief-local-ai-support-yin-restore-po-2026-12-21`。  
> **关联**：[`task-confide-safety-routing-fix.md`](./task-confide-safety-routing-fix.md) · [`task-local-ai-reflection-companion-shipping.md`](./task-local-ai-reflection-companion-shipping.md) · [`../audit/RISK_REGISTER.md`](../audit/RISK_REGISTER.md)（V-02 / Route X 口径）

## 0. 大白话

Armstrong（PO）在 **2026-12-21 02:15 UTC+8** 正式书面拍板两件事：

1. **按综合安全策略，正式放开 Thought Drop 第 3 层 Local AI 自动回复**——取代 Route X 下发布链不到生成（`release-no-generate` / 第 3 层闸门 `return false`）的口径。
2. **同步恢复 Support Yin 里的 Pro 订阅收费与 Local AI Companion Add-on 加收费**——取代 Plan A（PR #1776 `fix(checkout): pause Pro and companion add-on sale`）的暂停售卖。

本刀只把这两项决定写成简明 Brief 与条目片，供刀 1、刀 2 对齐实现与验收；**本刀不改代码**。

---

## 1. 产品拍板（2026-12-21 02:15 UTC+8 · 勿再问，除非书面改口）

| 项 | 口径 |
|---|---|
| 拍板人 / 时间 | Armstrong（PO）· 2026-12-21 02:15 UTC+8 · 正式书面拍板 |
| 决策一 | Thought Drop **第 3 层 Local AI 自动回复正式放开**，前提是 §2 的 **4 层综合安全策略**全部落地。 |
| 决策一取代 | **Route X**：对客英文 Thought Drop 固定句、`release-no-generate`、第 3 层闸门不放行生成的暂停口径。 |
| 决策二 | **Support Yin 恢复 Pro 订阅收费**与 **Local AI Companion Add-on（Lifetime）加收费**，范围见 §3。 |
| 决策二取代 | **Plan A（PR #1776）**：隐藏 Support 结账卡、恢复停售 locale 切片、Worker 结账 fail-closed（`410 plan_a_new_checkout_disabled`）、隐藏 Lifetime Companion 推荐位。 |
| 暂缓项 | **「Yin 动嘴时下巴与肩膀界线微变」问题暂不动、留待后续讨论**；三刀均不处理。 |

---

## 2. 决策一：Thought Drop 第 3 层 Local AI 自动回复 — 4 层综合安全策略

| 层 | 策略 | 要求 |
|---|---|---|
| ① 前置硬闸门 | **保留全部 4 道前置硬闸门**：`safety_redirect`、`aggression_toward_others`、向量语义危机检测、`safetyGenerateLatch` 会话熔断 | 任一闸门命中即**不生成**，照旧走既有安全/语料/固定句路径；**仅放行第 3 层 `FALLBACK`** 路由进入 Local AI 生成。不得因放开而削弱或绕过任何一道闸门。 |
| ② 输出净化 | 强化 `focus-tiger/desktop/companion/l2Sanitize.js` | 拦截 **医疗 / 用药 / 心理治疗 / 专业身份**（自称医生、治疗师、咨询师等）类回复，命中即**自动回退**到既有语料/固定句，不把该回复展示给用户。 |
| ③ 定位提示与用户开关 | Thought Drop 卡内**常驻温和非医疗定位提示** + **默认开启的用户可控开关** | 提示语温和、不吓人，明确 Yin 的回复不是医疗或心理治疗建议；开关默认开启，用户可随时关闭 Local AI 自动回复，关闭后回到放开前的固定句/语料表现。 |
| ④ 人设约束 | 优化 `focus-tiger/desktop/companion/l2Persona.js` | 回复 **1–2 句**、**紧扣用户输入**、**不说教**；保持 Samatia 温和陪伴基调。 |

---

## 3. 决策二：Support Yin 收费恢复范围

| 范围 | 要求 |
|---|---|
| 前端 Support Yin | 恢复 **Pro 订阅卡** 与 **Companion Lifetime Add-on 卡**；恢复 `focus-tiger/src/ui/MembershipUnlockUI.js` 中的 **Companion 推荐位**。 |
| 销售文案 | 恢复**正式销售文案**（替换 Plan A 停售切片文案），EN + JA 与现有 locale 切片口径一致。 |
| Worker 结账端点 | `focus-tiger/cloud` 结账端点**默认开放**：`/api/create-pro-checkout-session`、`/api/create-companion-addon-checkout-session`（及会员结账相关端点）；不再默认走 `cloud/src/lib/planAOption1NewCheckoutDisabled.ts` 的 `410 plan_a_new_checkout_disabled`。 |
| 不在范围 | 不改价格、不改 Stripe 商品配置、不影响 Tip / Sanctuary / Art Collection 等其他结账端点。 |

### 3.1 合并后本机部署与 410 解除探活验收（由 Armstrong 本机执行）

1. 刀 2 合入 `develop` 后，在本机 `focus-tiger/cloud` 执行 `npx wrangler deploy`（部署前静态核对 `wrangler.jsonc` 与依赖）。
2. 对生产 Worker 的 Pro 与 Companion Add-on 结账端点各发一次探活请求：确认**不再返回 `410 plan_a_new_checkout_disabled`**。
3. 在 `/?product=1` 打开 Support Yin：确认 Pro 卡、Companion Lifetime Add-on 卡与推荐位可见、正式销售文案正确；**不做真实付款**。
4. 部署与探活结果记录到新的 `kind: deploy` 过程片；人工验收由 Armstrong 决定，AI 不标已验。

---

## 4. 3 刀零冲突拆分

| 刀 | 负责 | 分支 | 边界 |
|---|---|---|---|
| 刀 1 | 修复甲 | `feat/reopen-local-ai-layer3-thought-drop` | Local AI 4 层安全策略与第 3 层 `FALLBACK` 放行：`desktopCompanionL2Route.js` 闸门、`l2Sanitize.js`、`l2Persona.js`、Thought Drop 定位提示与开关、对应单测与条目片。不碰 Support Yin 收费与 Worker 结账。 |
| 刀 2 | 修复乙 | `feat/restore-support-yin-pro-and-local-ai-addon` | Support Yin 前端收费卡、`MembershipUnlockUI` 推荐位、正式销售文案、`focus-tiger/cloud` 结账端点默认开放、对应单测与条目片。不碰第 3 层生成与安全闸门。 |
| 刀 3 | 修复丙 | `docs/brief-local-ai-support-yin-restore-po-2026-12-21` | 仅新建本 Brief 与两篇条目片；零代码改动，不改任何已有文件。 |

三刀各自新建过程片，不改共享汇总表；如需更新 `RISK_REGISTER.md` 中 V-02 / Route X 口径，由 PO 另行指派，不在三刀范围内。

---

## 5. 验收清单

### 刀 3（本 PR）
- 仅新增 3 个文件：本 Brief、`docs/task-entries/local-ai-support-yin-restore-po-2026-12-21.md`、`docs/tracker-entries/docs-brief-local-ai-support-yin-restore.md`。
- `npm run docs:check` 与 `npm run docs:consistency-check` 全绿；`git merge-tree` 对 `origin/develop` 零冲突。

### 刀 1（实现后）
- 4 道前置硬闸门全部保留且命中时不生成；仅第 3 层 `FALLBACK` 可进入生成。
- `l2Sanitize.js` 对医疗 / 用药 / 心理治疗 / 专业身份回复拦截并自动回退，有定向单测。
- Thought Drop 卡内常驻温和非医疗提示；开关默认开启、可关闭并持久。
- `l2Persona.js` 约束 1–2 句、紧扣输入、不说教。

### 刀 2（实现后）
- Support Yin 显示 Pro 订阅卡与 Companion Lifetime Add-on 卡，`MembershipUnlockUI` 推荐位恢复，正式销售文案正确。
- Worker 结账端点默认开放；合并后按 §3.1 完成本机部署与 410 解除探活。

所有刀均**不标已验**；模拟测试不等于人工验收。

---

## 6. 暂缓项

- **「Yin 动嘴时下巴与肩膀界线微变」问题暂不动、留待后续讨论。**
