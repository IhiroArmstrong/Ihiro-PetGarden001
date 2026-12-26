---
ledger: Sanctuary Lifetime 含本地 AI、Support 去掉 $29.99 AI 加购卡、Sanctuary 改价 $99.99
kind: feature
status: 待合入
updated: 2026-12-26
---

# Sanctuary Lifetime 含本地 AI 与改价 $99.99（2026-12-26，Asia/Shanghai）

分支 `feat/sanctuary-lifetime-includes-local-ai-99`，基线 `origin/develop` @ `673a1688e`。不改 `ISSUE_LEDGER.md`。未推远端、未开 PR、未标已验。

## 改动

1. **Sanctuary Lifetime 直接解锁本地 AI**
   - `src/core/companionEntitlement.js`：`isCompanionEntitled()` 在 Pro 订阅（含宽限）与既有 `companion.addon.lifetime` 缓存之外，新增 `getEntitlementState({ storage, now }).lifetimeActive === true`（含 `focus-tiger.sanctuary-entitlement.v1` 的 Sanctuary 解锁信号）。免费用户前 3 次本地 AI 试用逻辑不变：Sanctuary 终身用户走 `via: 'paid'`，不消耗试用次数。
   - `desktop/companion/companionMainEntitlementGate.js`：主进程原本委托 `isCompanionEntitled()`，但其只读快照只读 entitlement cache、companion entitlement、试用三个键，读不到 Sanctuary 解锁键。现只读脚本追加读取 `focus-tiger.sanctuary-entitlement.v1`，并在快照存储替身中放入该键，使 Electron 主进程生成同样认可 Sanctuary Lifetime。非字符串的 Sanctuary 字段按失败关闭处理。
2. **Support 去掉第五张卡（$29.99 AI Add-on）**
   - `src/ui/SupportYinModalUI.js`：不再构建、刷新或排入栅格 companion add-on 卡；Support 面板为 Sanctuary Lifetime、Yin Membership、Samatia Pro、Buy Yin a Tea 四张卡（Pro 卡仍按既有规则在已拥有时隐藏）。加购的结账返回 / 感谢链路与注册表未改。
   - 文案：在既有切片 `src/locales/slices/support-membership-card.json` 覆盖 `SANCTUARY_BENEFIT_3`，三语写明包含本机 Local AI（EN “On-device Local AI companion included” / ZH “包含本机 Local AI 陪伴” / JA “端末内の Local AI コンパニオンを含む”）。未改基础三语字典，未新增切片，未改 `localeSliceModules.js`。
3. **改价 $99.99**
   - `src/ui/SanctuaryUnlockUI.js`：`SANCTUARY_LIFETIME_PRICE_USD` `'89.99'` → `'99.99'`（Support 卡与 Membership 卡引用同一常量）。
   - `cloud/wrangler.jsonc`：`STRIPE_SANCTUARY_PRICE_ID` → `"price_1UqkpVFuIhgJPGLia3HjRy1w"`。

## 测试

- `src/core/companionEntitlement.test.js`：新增 Sanctuary 解锁即授权、entitlement cache lifetime.active 即授权、Sanctuary 用户本地 AI 访问为 paid 且不扣试用、仅 Membership 仍不授权。
- `desktop/companion/companionMainEntitlementGateEdge.test.js`：原「lifetime (Sanctuary) only → denied」按新口径改为 entitled；新增 Sanctuary 独立存储键授权、未解锁 / 缺失 / 损坏 / 非字符串拒绝、只读脚本含 Sanctuary 键。
- `desktop/companion/companionMainEntitlementGate.test.js`：只读脚本断言加入 `sanctuaryEntitlement` 字段。
- `src/ui/SupportYinModalUI.test.js`：beige CTA 数 5 → 4；加购结账状态断言改为断言加购卡与 CTA testid 不再出现。
- `src/core/commerceProductRegistry.test.js`、`src/core/supportPaidCardParallelListContract.test.js`：其余 Support 卡产品仍要求接线与卡 testid；对已下架的 companion-addon 改为断言其卡与 CTA 接线不再出现。

## 未改

历史文档中的 $89.99 说明（`docs/YIN_SANCTUARY.md` 等）未在本刀更新。
