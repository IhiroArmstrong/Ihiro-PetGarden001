---
id: feat-restore-support-yin-pro-and-local-ai-addon
kind: feature
status: 已实现待合并（Worker 需合并后本机 wrangler deploy）
updated: 2026-12-21
---

PO（2026-12-21 02:15 UTC+8）拍板恢复 Support Yin 的 Pro 与 Local AI Companion Add-on 新购结账：

- 客户端：`PLAN_A_OPTION1_STOP_NEW_CHECKOUT = false`（恢复第四卡 Pro、第五卡 Companion Add-on 及 `mayOfferCompanionLifetimeAddon()`）；保留 `SupportYinModalUI.js` 410 `plan_a_new_checkout_disabled` 兜底映射与 `companionEntitlement.js` 生产 fail-closed 护栏。
- 文案与门禁：原地更新 `plan-a-option1-support-sale-stop.json`（保留文件名不改 `localeSliceModules.js`）恢复 en/zh/ja 正式销售文案（去掉旧 Confide 与暂停售卖措辞）；更新 `plan-a-guest-confide-copy-policy.js` 白名单与 `e2e/payment-click-contract.spec.js`。
- Worker：`cloud/src/lib/planAOption1NewCheckoutDisabled.ts` 默认恢复开放结账，保留 `PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED=false|0` 熔断；合并后需在本机执行 `wrangler deploy` 更新线上 Worker（见 `docs/INFRA_SNAPSHOT.md`）。
