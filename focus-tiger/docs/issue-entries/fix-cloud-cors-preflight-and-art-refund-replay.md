---
ledger: Wave 10-F · focus-tiger/cloud API 体检与零冲突修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Cloud API · CORS 预检缺口与 Art Collection 退款重放修复

## 问题定位

对 `focus-tiger/cloud/` 全量现有单测（`npm test` 175/175 与 2 个未列入脚本单测 5/5）及 Stripe 支付/Webhook、Entitlement、Practice Backup、CORS/路由注册进行逐模块体检后，确认以下两类 P0/P1 真实缺陷：

1. **浏览器 / Electron（`focus-tiger://app`）跨域 CORS 预检缺口（P0/P1）**：
   - `focus-tiger/cloud/src/index.ts` 的 `OPTIONS` 预检白名单遗漏了 `/api/create-art-collection-checkout-session`、`/api/confirm-art-collection-session`、`/api/verify-art-collection`、`/api/art-collection-hd` 与 `/api/system-maint/latest`，导致前端发送带 `Content-Type: application/json` 的跨域预检落入路由的 `405 Method Not Allowed` 分支，直接阻断 Art Collection 结账/确认/恢复流程。
   - `focus-tiger/cloud/src/lib/cors.ts` 的 `Access-Control-Allow-Methods` 仅返回 `POST, OPTIONS`，缺少 `GET` 与 `DELETE`，阻断客户端跨域 `DELETE /api/co-practice-research-ingest`（携带 `Authorization: Bearer` 头）与 `GET` 预检。
2. **Art Collection 退款后重放同 `sessionId` 绕过撤销（P1）**：
   - Stripe 退款后 Checkout Session 仍保持 `payment_status: "paid"`。`artCollectionKv.ts` 的 `grantArtPiece` 仅检查 `existing && !existing.revokedAt`，未拦截与已撤销记录相同的 `receiptId`。
   - 重放已退款 `sessionId` 调用 `POST /api/confirm-art-collection-session`（或延迟重放 `checkout.session.completed` Webhook）会清除 `revokedAt`、重复扣减限量版名额并重新签发 HD 原图下载链接。

## 修复内容

- `focus-tiger/cloud/src/lib/cors.ts`：`Access-Control-Allow-Methods` 补齐为 `GET, POST, DELETE, OPTIONS`。
- `focus-tiger/cloud/src/index.ts`：`OPTIONS` 预检白名单补齐上述 5 条浏览器调用的 `/api/` 路由。
- `focus-tiger/cloud/src/lib/artCollectionKv.ts`：新增 `isArtReceiptRevoked`；`grantArtPiece` 拒绝复活与已撤销记录相同 `receiptId` 的购买（仍保留新订单不同 `receiptId` 再次购买的能力）。
- `focus-tiger/cloud/src/routes/confirmArtCollectionSession.ts` 与 `focus-tiger/cloud/src/routes/stripeWebhook.ts`：在计入限量版与写 KV 前拦截已退款 `receiptId` 重放。
- 回归单测：更新 `src/lib/cors.test.ts`（含静态校验 `src/index.ts` 全部浏览器路由均覆盖 `OPTIONS` 预检）、`src/lib/artCollectionKv.test.ts`，新增 `src/routes/confirmArtCollectionSession.test.ts`（修前 3/3 必红，修后全绿）。

## 待人工/线上验收

- 待部署到 Cloudflare Worker 后，在 Electron（`focus-tiger://app`）与 Web 实测 Art Collection 结账/确认、`DELETE /api/co-practice-research-ingest` 及退款后重放拦截。本记录不标已验。
