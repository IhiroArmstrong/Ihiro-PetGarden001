---
ledger: 前端云端通信与结账 / 画作错误出口收敛审计
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/cloud-api-client-and-checkout-error-resilience

基线：`origin/develop` `e5e83e7d6`。纯 `src/core/` 代码 + 离线 Node 单测（不跑 Playwright / 浏览器）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/cloudApiClient.js` | **发现并最小修复真实漏点**：抛出的错误 `message` 会直接带上底层文本。① Web `fetch` 断网 / DNS 失败原样抛 `TypeError: Failed to fetch`；外部 abort 原样抛 `This operation was aborted`。② 非 2xx 且响应体不是 JSON（Cloudflare 502/504 HTML）时 `message` 为 `HTTP 502` / `HTTP 504`。③ 服务端 `detail` 若是异常文本 / HTML 片段会原样成为 `message`；`detail` 为对象时变成 `[object Object]`。④ 桌面 IPC：`cloudPostJson` 抛出的 `fetch failed`、`Error invoking remote method ...` 及堆栈原样透传；失败信封 `detail` 为非 snake_case 文本时原样透传，缺 `detail` 时回落为 `HTTP 0` / `HTTP 502`。修法：与桌面 `stableCloudErrorDetail` 同口径，只保留 snake_case 稳定码（如 `rate_limited`、`wrong_passphrase`、`cloud_path_blocked`、`timeout`），其余一律收敛为 `cloud_http_error`（有 HTTP 状态）或 `cloud_network_error`（无状态 / 传输失败）。保留同一个错误对象（`AbortError` 名称、`status`、`body` 不变），`timeout`（408）与 `cloud_api_unconfigured` 契约不变，公开导出与返回结构不变。204 / 空体 / 畸形 JSON / `null` 成功响应原本就吞掉解析错误并返回 `null`，未抛 `SyntaxError`，保持不变。 |
| `src/core/checkoutErrorOverlayPolicy.js` | 未发现漏点。只返回 `show-on-open` / `leave-closed` 两个决策值，不接触错误文本。未改。 |
| `src/core/cloudPresenceDegradedHint.js` | 未发现漏点。通知回调不带参数，结果只含布尔值与稳定 reason 码。未改。 |
| `src/core/artCollectionPurchase.js` | 未发现漏点。纯规则函数，只返回 `unknown_sheet` / `email_required` 等原因码与 403/404 状态。未改。 |
| `src/core/artCollectionHd.js` | 未发现漏点。下载 / 读体 / 写缓存失败均捕获并返回 `unavailable` / `denied` / `empty` / `missing_grant`，不抛出也不携带底层报错文本。未改。 |

## 既有单测同步

两处既有断言原先锁定旧的 `HTTP ${status}` 消息，随收敛改为稳定码（断言数量不变，`status` / `body` 断言保留）：

- `src/core/cloudApiClient.test.js`：`HTTP 429` → `cloud_http_error`（2 处）
- `src/core/cloudApiVersionCheckoutTelemetryEdgeGuard.test.js`：`HTTP 0` → `cloud_network_error`，`HTTP 502` → `cloud_http_error`

## 新增 / 修改文件

- 修改：`src/core/cloudApiClient.js`
- 修改：`src/core/cloudApiClient.test.js`、`src/core/cloudApiVersionCheckoutTelemetryEdgeGuard.test.js`（仅上述断言期望值）
- 新增：`src/core/cloudApiClientAndCheckoutErrorResilience.test.js`
- 新增：本条目

未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。
