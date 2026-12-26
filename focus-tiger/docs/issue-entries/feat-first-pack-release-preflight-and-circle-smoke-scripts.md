---
ledger: 首包生产部署预检与 Focus Circle 双端点验脚本
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/first-pack-release-preflight-and-circle-smoke-scripts · 首包 Worker 预检与 Focus Circle 双端点验脚本

状态：**跟进中**（未标已验）。基线 `origin/develop` `e5e83e7d6`。分支 `feat/first-pack-release-preflight-and-circle-smoke-scripts`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 目的

对应统一架构任务排队表 `#07`（生产部署预检）与 `#10`（Focus Circle 双端点验）：先在共享电脑把校验脚本静态检查无误，后续 Armstrong 在 Mac 上一行跑完，不边试边改。

## 改动（仅新增 4 个文件，未改任何已有文件）

- `focus-tiger/scripts/check-first-pack-worker-preflight.mjs`
  - 默认只读静检 `focus-tiger/cloud/wrangler.jsonc`：JSONC 解析会剥掉字符串外的 `//` 与 `/* */` 注释（并容忍尾逗号）；核对 10 个 KV 绑定（TIP / SANCTUARY / MEMBERSHIP / OTP / PRACTICE_BACKUP / NEWSLETTER / YPE_PERSONALIZATION / GROWTH_METRICS / TASTE_LAYER / CUSTOM_RITUAL_SHARE）都存在且 `id` 非空；`STRIPE_SANCTUARY_PRICE_ID` 等于 `price_1UqkpVFuIhgJPGLia3HjRy1w`；`RESEND_FROM` / `NEWSLETTER_FROM` 非空；解析后的生效配置值里没有 `29.99` / `89.99` 残留（注释里的历史价格不计入）。
  - `--live <workerBaseUrl>`：只读探测 `OPTIONS /api/custom-ritual-shares/probe12345`（`Origin: https://twinsology.com`、`Access-Control-Request-Method: GET`），要求 2xx 且 `Access-Control-Allow-Origin` 为 `https://twinsology.com` 或 `*`；再探测 `/api/daily-message` 健康态。网络错误、超时、非 JSON 响应都收敛成 FAIL 项，不抛未捕获异常。
  - 导出 `runStaticPreflight` / `runLivePreflight` / `runPreflight`，支持注入 `wranglerPath` 与 `fetchImpl`；CLI 仅在直接执行时运行。退出码 0 通过、1 失败、2 参数错误。
- `focus-tiger/scripts/verify-focus-circle-live-e2e.mjs`
  - `--live <workerBaseUrl> [--prefix smoke-e2e-]`，全部走真实契约 `POST /api/focus-circle`（`schemaVersion: 1`）：A `create` → B 用 6 位 `code` `join` → A、B `online_heartbeat` → A `was_here_mark` 后 B `presence_peek` 核对 `hereTodayOthers >= 1` → A `witness_leave`（`FOCUS_CIRCLE_WITNESS_LEAVE_1`）后 B `witness_peek` 回读同一 `traceId` → `finally` 里 B、A 依次 `leave`。
  - 成员 ID 必须是 UUID，无法带前缀；因此建圈后用 `identity_set` 把昵称设为 `<prefix>A` / `<prefix>B`（昵称上限 16 字符），便于辨认测试成员。打标签失败只记 INFO，不影响结论。
  - 只要拿到 `circleId`，`finally` 总会尝试 B、A 各 `leave` 一次（服务端对非成员 `leave` 是空操作），即使 join 响应丢失也不会留下测试成员。
  - 导出 `runFocusCircleLiveE2e({ baseUrl, fetchImpl, prefix, ... })`。逐步打印 PASS/FAIL，退出码 0 / 1，参数错误 2。
- `focus-tiger/scripts/firstPackReleasePreflightAndCircleSmoke.test.js`：22 个离线单测（mock fetch + 临时 fixture）。
- 本记录。

## 与派单描述的差异（按真实 Worker 契约）

- `/api/daily-message` 在 `cloud/src/index.ts` 中只接受 POST，GET 返回 405 `method_not_allowed`。因此 live 健康探测改为 POST `{ locale: "en", localDate }`；该处理只读冻结的每日智慧池，不写任何数据。若按 GET 探测，线上会恒为 FAIL。
- 当前 `wrangler.jsonc` 的 `ALLOWED_ORIGIN` 为 `http://127.0.0.1:5173`。线上 CORS 是否放行 `https://twinsology.com` 取决于部署环境的实际变量（相关 CORS 修复在待推 bundle 中），本刀未对线上 Worker 发请求，live 结果需在 Mac 上实测。

## 验证

- `node scripts/check-first-pack-worker-preflight.mjs` 对真实 `wrangler.jsonc`：15 项全 PASS，退出码 0。
- 新增单测 Node v24.24.0 与 Node v20.20.2 均 22/22 通过。
- `docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check` 全绿。
- 未跑 Playwright，未对线上 Worker 发请求。

## 未做

- 未改 `pack-bundle.mjs`、`verify-first-pack-cloud-gate.js`、`release-build-qa-guard.test.js`、`src/**`、`cloud/**`、`desktop/**`、`marketing-site/**`。
- 未做线上 live 实测。本记录不等于人工已验。
