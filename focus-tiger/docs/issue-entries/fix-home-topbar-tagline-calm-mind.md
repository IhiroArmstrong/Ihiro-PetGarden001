---
ledger: 首页顶栏左侧品牌宣传语更新为 Armstrong 拍板新句
kind: progress
status: 待合入
updated: 2026-12-29
---

# fix/home-topbar-tagline-calm-mind

分支 `fix/home-topbar-tagline-calm-mind`，基线 `origin/develop` @ `402da4337`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动

- 按 Armstrong 拍板更新 `focus-tiger/src/locales/slices/home-topbar-brand-tagline.json` 中的 `HOME_TOPBAR_BRAND_TAGLINE`：
  - EN：`Calm Mind. Clear Thinking. Better Creation.`
  - JA：`静かな心。澄んだ思考。よりよい創造。`
  - ZH：`心静。思明。更好的创造。`
- 同步更新 `focus-tiger/src/ui/homeLayoutV2TopBarBrandTagline.test.js` 的三语期望文案，保留全部断言。
- 原记录 `feat-home-topbar-brand-tagline.md` 保留为历史记录；官网定位文案不变。
- 未改样式与布局、冻结主语言文件或 `localeSliceModules.js`。

## 状态

- 源码已更新为新文案；未做浏览器实拍，未标已验。
