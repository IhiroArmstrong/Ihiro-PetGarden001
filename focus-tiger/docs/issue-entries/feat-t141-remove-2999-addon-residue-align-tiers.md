# T141 · 定价历史残留清理与三档口径终检（阶段 0 P0）

- 日期：2026-12-28（北京时间）
- 分支：`feat/t141-remove-2999-addon-residue-align-tiers`
- 基准：origin/develop = `19cf76ab6`
- 任务：T141
- 状态：已出零冲突绿包，未 push、未开 PR；待 CI 与人工确认，未标已验。未改 ISSUE_LEDGER.md。

## 背景
90 天事前验尸行动计划根因 4：`companionAddonSku.js` / `supportPaidCardPresentation.js` 仍含 Plan A 一次性 Companion Add-on 逻辑。首包已停售该 Add-on（Sanctuary Lifetime 已包含本机 Local AI），本刀清掉残留并锁定三档口径。

## 改动
- `src/core/entitlement/companionAddonSku.js`：删除 `COMPANION_ADDON_LIFETIME_PRICE_USD = 29.99` 与 `COMPANION_ADDON_LIFETIME_STRIPE_PRICE_ID`；`mayOfferCompanionLifetimeAddon()` 恒返回 `false`；移除不再使用的 `PLAN_A_OPTION1_STOP_NEW_CHECKOUT` 导入。保留 `COMPANION_ADDON_LIFETIME_SKU` / `ITEM_ID` 与目录隔离函数。
- `src/core/companionAddonCheckout.js`：不再导入或再导出 Add-on 价格；保留历史 Stripe 回跳确认 `confirmCompanionAddonReturnQuery` / `bootCompanionAddonReturnConfirm` 与缓存写入。
- `src/core/supportPaidCardPresentation.js`：`showAddon` / `addonSettled` 恒为 `false`；网页 Local AI 说明 `showWebLocalAiNote` 的可见性规则保持原样（内部沿用旧 Add-on 可见条件，只影响说明文字，不展示任何 Add-on 卡）。
- `src/ui/SupportYinModalUI.js`：删除不可达的 `companion-addon` 结账分支、`/api/create-companion-addon-checkout-session` 路径、`SUPPORT_COMPANION_ADDON_ERROR` 与从未赋值的 `companionAddonCheckoutStatusEl` 引用；注释去掉旧价字样。
- `src/ui/MembershipUnlockUI.js`：删除始终隐藏的 Companion Add-on 引导文案与按钮（`yin-membership-companion-addon`）及其 `mayOfferCompanionLifetimeAddon` / `isCompanionAddonActive` / `getEntitlementState` 引用。
- 单测：`companionAddonSku.test.js`、`supportPaidCardPresentation.test.js`、`supportVoiceInputMeterAndWorkEndEdgeGuard.test.js`、`membershipCompanionUpsellRetired.test.js`、`SupportYinModalUI.test.js` 的旧行为断言改为锁定「已停售」新契约，断言数量不减。
- 新增 `src/core/entitlement/t141PricingTierAlignmentGuard.test.js`：扫描 `src/` 非测试源码不含旧 Add-on 价格与 Stripe Price id；Add-on 不再被提供或展示；Support / Membership 面板无 Add-on 售卖或结账路径；三档价格为 `6.99` / `12.99` / `99.99`；历史 Add-on 缓存仍可读并解锁本机 AI。

## 三档口径
- Membership：`$6.99/mo`（`MEMBERSHIP_PRICE_DISPLAY = '6.99'`）
- Samatia Pro：`$12.99/mo`（`FOCUS_TIGER_PRO_PRICE_DISPLAY = '12.99'`）
- Sanctuary Lifetime：`$99.99` 买断（`SANCTUARY_LIFETIME_PRICE_USD = '99.99'`，保留 `Sanctuary Lifetime` 名称）

本刀未新增用户可见文案，因此未新增 locale slice。

## B-track 兼容边界
- 保留历史 Add-on 购买者的只读权益：`companion.addon.lifetime` SKU id、`focus-tiger.companion-entitlement.v1` 缓存、`isCompanionAddonActive` / `isCompanionEntitled`、历史回跳确认与 `commerceProductRegistry.js` 中的 `companion-addon` 回跳/感谢行。
- 未改 `entitlementGate.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、cloud Worker 路由。

## 边界
- 未改 `marketing-site/*`、`RetentionTelemetry.js`、语音 TTS 文件、`SimpleSitUI.js`、`firstPracticeGentleTriggerTip.js`、`WideIdleMoreMenu.js`、`LoginItemPreferenceUI.js`、`docs/Z_INDEX.md`、`ConfideToYinUI.js`、`homeLayoutV2RightWire.js`、左栏文件、`src/main.js`、冻结 `en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- 冻结 locale JSON 与 `plan-a-option1-support-sale-stop.json` 中仍保留 `SUPPORT_COMPANION_ADDON_*` / `CONTENT_UNLOCK_COMPANION_*` 键，但已无任何界面读取它们，且不含旧价。
- `cloud/.env.example` 注释里仍有一行 Add-on Stripe 说明，属 cloud 配置注释，非应用内展示，本刀未改。
