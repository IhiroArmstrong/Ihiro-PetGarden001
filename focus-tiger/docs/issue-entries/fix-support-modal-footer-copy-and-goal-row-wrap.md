---
ledger: Support 弹窗底栏残留 lifetime companion add-on 文案；左栏目标行被 Mark done / Remove 挤成窄列
kind: progress
status: 待人工测试
updated: 2026-12-26
---

# fix/support-modal-footer-copy-and-goal-row-wrap

## 本支

- 基线：`origin/develop` = `f6b5562a9`。
- Support 弹窗底栏 `SUPPORT_WEB_LOCAL_AI_NOTE` 由切片 `src/locales/slices/samatia-display-name.json` 覆盖。EN 仍写 “Pro and the lifetime companion add-on”，ZH 仍写「Pro 或终身加购本机 AI 陪伴」。按首包口径（$29.99 companion add-on 卡已撤，本机 AI 含在 Samatia Pro 与 Yin's Sanctuary Lifetime）改为：
  - EN: “On the desktop app, Samatia Pro and Yin's Sanctuary (Lifetime) include on-device Local AI replies in Thought Drop when the interface is English or Japanese.”
  - ZH: 「在桌面应用里，Samatia Pro 与阿寅的圣所（终身版）包含觉察一句的本机 AI 陪伴回复，适用于英语或日语界面。」
  - JA: 原切片写「寅と話すがゲストに開いた後…この版では未公開」，与 EN/ZH 及当前已售口径不一致，且未点名产品。改为与 EN 同义：「デスクトップアプリでは、Samatia Pro と阿寅の聖域（生涯版）に、表示言語が英語または日本語のときの「寅と話す」の端末内 Local AI の返事が含まれます。」
- 未改基础字典 `en.json` / `ja.json` / `zh.json` 与 `localeSliceModules.js`。帮助中心切片里的 “lifetime companion add-on” 不在 Support 弹窗内，本支未改。
- 左栏目标行：行布局在独立组件 `src/ui/GrowthJourneyDetailUI.js` 的注入样式（`.growth-journey-detail__goals-item` 原为横向 flex + `space-between`，操作区 `flex-shrink: 0`，目标文字被挤窄）。改为纵向排列：目标文字 `width: 100%`，`Mark done` / `Remove` 落在下一行左侧。未改 `homeLayoutV2DesignFreezeSkeleton.js`、`homeLayoutV2JourneyStageTips.js`、`growth-state.json`。
- 单测：新增 `src/locales/slices/supportModalFooterFirstPackCopy.test.js`、`src/ui/growthGoalRowStackLayout.test.js`。
- 未改 ISSUE_LEDGER 已有行。未跑 Playwright。

## 仍须

- 人工：Mac 宽屏 `/?product=1` 看 Support 弹窗底栏三语，以及左栏已有目标时文字整行、按钮在下一行。模拟测试不等于账本人工验收。
