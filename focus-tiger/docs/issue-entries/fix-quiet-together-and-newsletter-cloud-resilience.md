---
ledger: '首包韧性 · Quiet Together 同坐计数与邮件订阅/每日一句云端路由边界加固'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/quiet-together-and-newsletter-cloud-resilience

状态：**跟进中**（未标已验；未 push、未开 PR）。基线为开工时最新 `origin/develop` `e5e83e7d6`。未改 `ISSUE_LEDGER.md` 已有行。纯 `focus-tiger/cloud/` 路由与定向单测，未跑 Playwright。

## 审计范围
- `focus-tiger/cloud/src/routes/lanternPresence.ts`（Quiet Together 同坐计数）
- `focus-tiger/cloud/src/routes/subscribeNewsletter.ts`
- `focus-tiger/cloud/src/routes/unsubscribeNewsletter.ts`
- `focus-tiger/cloud/src/routes/dailyMessage.ts`
- 只读核对：`lib/lanternPresenceKv.ts`、`lib/newsletterKv.ts`、`lib/newsletterWelcome.ts`、`lib/resend.ts`、`lib/validate.ts`、前端 `workerNewsletterProvider.js`（只按 HTTP 状态映射错误码，不读 `detail`）。

## 发现并修复的真实漏点
1. **订阅 KV 故障裸抛**：`upsertNewsletterSubscriber` 的 KV `get`/`put` 抛错时异常直接冒出 handler，Worker 变成裸 500，可能带 KV key（含邮箱）。现捕获并返回受控 `503 storage_unavailable`，响应不含内部信息。
2. **订阅 502 回显 Resend 原始 detail**：欢迎信被拒时 `detail` 直接放上游返回文本（可能含服务商报错、收件地址或 key 诊断）。现固定为 `resend_failed`；状态 502 与错误码 `welcome_unsent` 不变。日志也不再记录上游 detail。
3. **发送函数抛错裸抛**：注入或底层 sender 抛错时异常冒出 handler。现按发送失败处理，返回同样的受控 `502 welcome_unsent`，订阅记录保留以便下次重试。
4. **欢迎信已发出后写 `welcomeSentAt` 失败拖垮成功结果**：Resend 已接受、订阅已写入，但标记写入抛错会变成裸 500。现改为尽力而为，仍返回 `200 { ok: true }`。
5. **退订 KV 故障裸抛**：按 token 读 locale、删除订阅/索引时 KV 抛错会裸 500。现返回与 `NEWSLETTER_KV` 未绑定相同的受控 503 页面，不含内部信息。
6. **超长退订 token 会打到 KV**：生成的 token 为 64 位 hex；超长 token 不可能匹配，却会被当作 KV key 查询，可能超过 KV key 上限而抛错。现超过 256 字符的 token 直接按未知 token 处理（同样的 200 无效链接页 / POST `{ ok: true }`），不访问 KV。
7. **同坐计数被损坏的远期过期时间污染**：KV 记录里若有损坏的远期 expiry（如 `1e308`），会被一直计入人数；且人数上限保留最晚过期的会话，下一次 heartbeat 会把真实同坐者挤掉。现在路由读出记录后丢弃超过「当前时间 + TTL 120s + 10 分钟容差」的 expiry；`peek` 与写回后的 `sitting` 不超过上限 400。正常记录（expiry ≤ 写入时刻 + 120s）不受影响。
8. **非有限的服务端时钟**：注入的 `nowMs` 为 `NaN`/`Infinity` 时会写入 `null` expiry 或误计。现回落到真实时钟（该参数不来自请求）。

## 已稳健、用单测锁定的现状
- 四个路由对畸形 JSON、空 body、`null`/数组/原始值 body、缺参均返回受控 400。
- `lanternPresence`：非法、超长、含控制字符、非字符串 `sessionId` 返回 `400 bad_session_id` 且不写入；KV `get`/`put` 抛错返回受控 `kv_failed`，不带内部文本（沿用既有 500 状态码，不改公开契约）；损坏 KV 记录按空处理；`__proto__` / `constructor` 键被忽略，原型未被污染。
- `subscribeNewsletter`：邮箱空白与大小写归一为同一条记录；重复订阅幂等且不再发欢迎信；首次与重复订阅响应完全一致，不泄露是否已订阅；非法/超长邮箱 400；KV 未绑定 503 `misconfigured`；Resend 未配置 503；损坏的订阅记录会被干净替换；异常 locale 回落 `en`。
- `unsubscribeNewsletter`：有效 token 删除订阅与索引，重复退订幂等 200；缺失/过短/未知 token 200 且不暴露是否存在；损坏的 token 索引或订阅记录不 500；恶意 token / locale 不回显。
- `dailyMessage`：不访问 KV；异常 `locale` 回落 `en`，异常 `localDate` 只要是非空字符串即照常返回冻结的 14 条池，不抛 `RangeError`。

## 新增测试
- `focus-tiger/cloud/src/routes/quietTogetherAndNewsletterResilience.test.ts`（27 条）

## 零冲突
未碰 `cors.ts`、`index.ts`、`customRitualShare.ts`、`focusCircle.ts`、`focusCircleWasHereKv.ts`、Sanctuary checkout/confirm/verify、`requestRestoreOtp.ts`、Companion add-on 路由、`planAOption1NewCheckoutDisabled.ts`、`focus-tiger/src/**`、`desktop/**`、`scripts/**`、`marketing-site/**`、`ISSUE_LEDGER.md` 及在架 `.gate.json` 已覆盖文件。
