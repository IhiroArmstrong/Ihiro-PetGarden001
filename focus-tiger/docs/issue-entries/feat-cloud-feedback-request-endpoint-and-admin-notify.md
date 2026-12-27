---
ledger: 首包必做 · #28 应用内反馈表单 + 管理员即时通知 · 后端切片 #28a
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/cloud-feedback-request-endpoint-and-admin-notify（2026-12-27，Asia/Shanghai）

分支 `feat/cloud-feedback-request-endpoint-and-admin-notify`，基线 `origin/develop` `b89b065e4`。后端切片 #28a：Cloudflare Worker `POST /api/feedback`、KV 持久化、管理员即时通知（Webhook + Resend，尽力发送）。未 push、未开 PR、未部署 Cloudflare、未标已验。`task-lines-issue-map` 中没有与产品项 #28 对应的 Epic 行，故不写 `Relates to #Epic`。

## 接口契约（前端切片 #28b 对齐）

- `POST /api/feedback`，沿用现有 CORS / OPTIONS 规则（`ALLOWED_ORIGIN`、本地开发；Electron 桌面端经主进程转发请求，不受浏览器 CORS 限制）。
- 请求体：`{ category: 'bug' | 'idea' | 'question' | 'other', message: string（trim 后 1..2000）, replyEmail?, appVersion?, locale?: 'en' | 'zh' | 'ja', platform? }`。`replyEmail` 非空时须符合基本邮箱格式且 ≤254；`appVersion` / `platform` trim 后 ≤64；非空非法 `locale` 拒绝。
- 成功：`200 { ok: true, id, notified }`。
- 失败：`400 { ok: false, code: 'INVALID_INPUT', message }`；同一 IP 10 分钟内第 6 次起 `429 { ok: false, code: 'RATE_LIMITED', message }`；无可用 KV 或写入失败 `503 { ok: false, code: 'STORAGE_UNAVAILABLE', message }`。错误响应不含内部堆栈或 KV 错误文本。

## 改动

- `focus-tiger/cloud/src/routes/feedback.ts`（新增）：校验、按 IP 固定窗口软限流（KV 键 `feedback-rl:<ip>:<window>`，`expirationTtl: 600`）、写入 `feedback:<ISO_TS>:<id>`（`env.FEEDBACK_KV ?? env.GROWTH_METRICS_KV`）。存储成功后尽力通知：配置了合法 http(s) `ADMIN_NOTIFY_WEBHOOK_URL` 时 POST 精简 JSON（`text`、`title`、`category`、`message`、`replyEmail`、`locale`、`appVersion`、`platform`、`id`、`submittedAt`）；同时配置 `ADMIN_FEEDBACK_EMAIL` 与 `RESEND_API_KEY` 时复用 `lib/resend.ts` 与 `RESEND_FROM` 发管理员邮件。通知带 5 秒超时并吞掉异常；任一通道成功则 `notified: true`，均未配置或全部失败则 `false`，用户始终得到 200。
- `focus-tiger/cloud/src/index.ts`：注册 `POST /api/feedback` 与 OPTIONS 预检。
- `focus-tiger/cloud/src/types.ts`：新增可选 `FEEDBACK_KV`、`ADMIN_NOTIFY_WEBHOOK_URL`、`ADMIN_FEEDBACK_EMAIL`。
- `focus-tiger/cloud/src/routes/feedback.test.ts`（新增）：FEEDBACK_KV 与 GROWTH_METRICS_KV 回退落盘、503、各类 400、限流第 6 次 429 且其他 IP 不受影响、Webhook 载荷、Resend 收件人与发件人、双通道失败仍 200 且已落盘、单通道成功、未配置静默跳过、Worker 路由与 CORS（含已配置的 `focus-tiger://app`）。

## 未改动

`focus-tiger/src/`（前端 #28b）、`marketing-site/`、`focus-tiger/docs/audit/`、`ISSUE_LEDGER.md`、`localeSliceModules.js`、`wrangler.jsonc`（未新增 KV 绑定；未绑定 FEEDBACK_KV 时回退 GROWTH_METRICS_KV）、`package.json`、`package-lock.json`。

## 验证

`focus-tiger/cloud` 全部单测与 `tsc --noEmit` 在 Node 24.24.0 与 Node 20.20.2 下运行。未部署、未做线上联调。
