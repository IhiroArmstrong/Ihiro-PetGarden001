---
ledger: Help Center 与用户面切片残留 lifetime companion add-on 旧口径
kind: progress
status: 待人工测试
updated: 2026-12-26
---

# fix/help-center-and-slices-sanctuary-99-copy

## 本支

- 基线：origin/develop = f6b5562a9。
- 扫描 src/locales/slices/*.json。在售首包口径：四张卡为 Buy Yin a Tea（$4.99）、Yin's Sanctuary（$99.99 一次性终身，含本机 Local AI）、Yin Membership（$6.99/mo）、Samatia Pro（$12.99/mo，含本机 Local AI）；无 $29.99 AI Add-on。
- help-center.json 旧句 “Pro or the lifetime companion add-on” / 「Pro 或终身加购本机 AI 陪伴」 / 「Pro または生涯版のコンパニオン追加購入」改为：
  - EN：Samatia Pro or Yin's Sanctuary (Lifetime)（5 处：INTRO、CONFIDE_NOTE、KB_FUNC_0010、KB_FUNC_0016、KB_EDU_0010）
  - ZH：Samatia Pro 或阿寅的圣所（终身版）（同样 5 处）
  - JA：仅 HELP_CENTER_ARTICLE_KB_EDU_0010_BODY 含旧追加购入口径，改为 Samatia Pro または阿寅の聖域（生涯版）。其余 JA 帮助条目未写该旧口径。
- 未改 samatia-display-name.json（待合入包 fix/support-modal-footer-copy-and-goal-row-wrap 已改 Support 底栏）、growth-state.json、基础字典 en.json / ja.json / zh.json、localeSliceModules.js。
- 未改 plan-a-option1-support-sale-stop.json：Support 第五张加购卡已撤，但 Membership 解锁面板在 Sanctuary Lifetime 且未持有旧加购时仍可能展示 CONTENT_UNLOCK_COMPANION_UPSELL。该切片由 planAOption1SupportMergedLocale.test.js 锁定为恢复销售文案，且 SupportYinModalUI.test.js 锁定 SUPPORT_COMPANION_ADDON_CTA = Unlock companion。本支不改这份切片，留给后续单独处理会员解锁里的加购引导。
- 回归单测：src/locales/slices/helpCenterSanctuary99FirstPackCopy.test.js。
- 未改 ISSUE_LEDGER 已有行。未跑 Playwright。未推送、未开 PR。

## 仍须

- 人工：Help Center 三语上述条目不再出现 lifetime companion add-on / 终身加购 / コンパニオン追加購入。
- 基础字典里仍有 Focus Tiger Pro、AI Companion Add-on 等键，已有待合入包 chore/locale-base-samatia-pro-title 覆盖基础字典，本支不碰。
