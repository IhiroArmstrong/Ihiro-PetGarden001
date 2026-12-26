---
ledger: '首包韧性 · 漏斗遥测与个性化数据写入/删除云端路由边界加固'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/funnel-and-personalization-ingest-cloud-resilience

状态：**跟进中**（未标已验；未 push、未开 PR）。基线为开工时最新 `origin/develop` `e5e83e7d6`。未改 `ISSUE_LEDGER.md` 已有行。纯 `focus-tiger/cloud/` 路由与定向单测，未跑 Playwright。

## 审计范围
- `focus-tiger/cloud/src/routes/monetizationFunnelIngest.ts`
- `focus-tiger/cloud/src/routes/coPracticeResearchIngest.ts`
- `focus-tiger/cloud/src/routes/ypePersonalizationIngest.ts`
- `focus-tiger/cloud/src/routes/ypePersonalizationDelete.ts`
- `focus-tiger/cloud/src/routes/t54ResearchIngest.ts`
- 只读核对：`lib/ypePersonalizationKv.ts`、`lib/ypePersonalizationAlgorithm.ts`、`lib/t54ResearchWhitelist.ts`、`lib/coPracticeResearchPayload.ts`、`lib/coPracticeResearchStudyId.ts`、`lib/monetizationFunnelKv.ts`、`index.ts` 路由分发（未改）。

## 发现并修复的真实漏点
1. **YPE 写入遇到异常 `uploadedAt` 返回误导性 500**：`ypePersonalizationIngest` 把非空字符串 `uploadedAt` 直接作为 `new Date(uploadedAt)` 传给记录/pack 时钟。值为无法解析的字符串（如 `"not-a-date"`、`" "`、`"2026-13-45"`、`"Infinity"`），或虽可解析但接近 Date 上限、导致 `expiresAt = now + 7 天` 溢出（如 `"+275760-09-13T00:00:00.000Z"`，且样本量达到出 pack 门槛）时，`toISOString()` 抛 `RangeError`，被 KV 的 try/catch 吞掉，返回 `500 kv_write_failed`，并且这次上传完全不落库。现新增路由内 `ypeIngestClock()`：上述情况回落到服务端当前时钟，与缺失 / 非字符串 `uploadedAt` 的既有行为一致；合法时间戳（含可表示的远期如 `9999-12-31`）行为不变。响应仍原样回显客户端传来的 `uploadedAt` 字符串，成功响应结构不变。

## 已稳健、用单测锁定的现状
- 五个路由对畸形 JSON、空 body、`null` / 数组 / 原始值 body 均返回受控 400，不写 KV。
- KV `get` / `put` / `delete` / `list` 抛错时均被路由捕获，返回受控错误码（既有 `500 kv_write_failed` / `kv_delete_failed` / `kv_list_failed`，沿用既有状态码，不改公开契约），响应不含 KV 内部报错文本或 KV key；YPE / T54 / co-practice 在 KV 未绑定时返回 `503 misconfigured`；漏斗 `TIP_KV` 未绑定时落入同一受控 `500 kv_write_failed`。
- `__proto__` / `constructor` / `prototype` 键：漏斗计数键与事件名按白名单丢弃；YPE signals 只取固定五个键；T54 将 `__proto__` 视为非白名单字段返回 `400 extra_fields`；co-practice 记入 `dropped`。均未污染 `Object.prototype`，也不会把任意键写入 KV。
- `ypePersonalizationDelete`：删除幂等（首次 `deleted: true`，重复 `deleted: false`），已存记录损坏也能删除；非法 / 过短 / 非字符串 id 返回 `400 bad_profile_id` 且不回显 id。
- co-practice：请求体 32 KiB 上限返回 413；DELETE 缺失 / 非法 Bearer 返回 `400 bad_study_id` 且不访问 KV；DELETE 幂等。
- 漏斗：无法解析的 `uploadedAt` 回落到当天；事件只保留最后 20 条，`at` 截到 40 字符。
- T54：缺失 / 空白 / 非字符串 `localResearchCode` 返回 `400 bad_code`。

## 备注（未改，供后续评估）
- co-practice DELETE 的 KV `list` 分页循环依赖服务端返回推进的 cursor；若 KV 返回 `list_complete: false` 且 cursor 不前进，会空转。Cloudflare KV 正常分页不会出现该情况，未改。
- T54 `extra_fields` 的 `detail` 与 co-practice 成功响应的 `dropped` 会回显客户端自己提交的未知字段名（可能很长）；属于既有公开契约，未改。

## 新增测试
- `focus-tiger/cloud/src/routes/funnelAndPersonalizationIngestResilience.test.ts`

## 零冲突
未碰 `cors.ts`、`index.ts`、`customRitualShare.ts`、`focusCircle.ts`、`focusCircleWasHereKv.ts`、`lanternPresence.ts`、`subscribeNewsletter.ts`、`unsubscribeNewsletter.ts`、`dailyMessage.ts`、Sanctuary / Membership / Pro / PracticeBackup / CompanionAddon / StripeWebhook / CheckoutReturn 路由、`focus-tiger/src/**`、`desktop/**`、`scripts/**`、`marketing-site/**`、`ISSUE_LEDGER.md` 及在架 `.gate.json` 已覆盖文件。
