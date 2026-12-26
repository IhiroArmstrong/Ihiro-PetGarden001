# fix/retire-companion-addon-upsell-copy

- 日期：2026-12-26（Asia/Shanghai）
- 基线：`origin/develop` = `aad46f65b`
- 背景：首包 Support 已撤下 $29.99 companion add-on 卡；Yin's Sanctuary（Lifetime，$99.99）直接包含本机 Local AI，Sanctuary Lifetime 用户无需再加购。

## 改动

1. `src/locales/slices/plan-a-option1-support-sale-stop.json`（EN/ZH/JA）
   - `SUPPORT_COMPANION_ADDON_BLURB`、`CONTENT_UNLOCK_COMPANION_UPSELL`：去掉「已买圣所终身版？一次性加购本机 AI 陪伴」引导，改为「Yin's Sanctuary (Lifetime) / 阿寅的圣所（终身版）/ 阿寅の聖域（生涯版）已直接包含本机 Local AI，无需另行购买」。
   - `SUPPORT_COMPANION_ADDON_CTA`、`CONTENT_UNLOCK_COMPANION_CTA`：「Unlock companion / Unlock AI Companion」→「Included / 已包含 / 含まれています」。
   - `SUPPORT_COMPANION_ADDON_CTA_OWNED`：「Unlocked」→「Included / 已包含 / 含まれています」。
   - `SUPPORT_COMPANION_ADDON_ERROR`：去掉「Companion add-on checkout / 陪伴加购结账」措辞。
2. `src/ui/MembershipUnlockUI.js`：会员 / 圣所「已激活」面板原先在 `lifetimeActive && !addonActive` 时常驻显示 companion 加购提示与「Unlock AI Companion」按钮（点击只是打开 Support，而 Support 已无该卡）。新增 `companionAddonRetired = true` 门控，首屏不再展示该加购引导。

## 单测

- `src/locales/slices/planAOption1SupportMergedLocale.test.js`：新增 2 条回归（三语无退役加购措辞；三语点名 Sanctuary Lifetime 已含本机 Local AI）。
- `src/ui/SupportYinModalUI.test.js`：4 条锁定断言改为新口径（断言数不变）。
- 新增 `src/ui/membershipCompanionUpsellRetired.test.js`：锁定面板加购提示被退役门控隐藏。

## 边界

未触碰 samatia-display-name.json、help-center.json、growth-state.json、contemplative-inquiry-ex1.json、GrowthJourneyDetailUI.js、main.js、基础 en/ja/zh.json、localeSliceModules.js。未跑 Playwright。未标已验。
