---
ledger: 首次反思卡仍显示旧口号 Walking the Yin Way? / 寅の道を歩む
kind: fix
status: 待合入
updated: 2026-12-29
---

# 清理首次反思卡旧口号（2026-12-29，Asia/Shanghai）

分支 `fix/first-visit-reflection-legacy-yin-way-copy`，基线 `origin/develop` @ `5802dffb3645b62e308c42aa5e6b2b55e8598464`。

## 原始问题

首次反思卡仍显示旧口号 `Walking the Yin Way?` / `寅の道を歩む`。

## 修改

- `src/ui/TigerReflectionMoment.js` 的 `_mountBrandTaglineIfNeeded()` 通过 `resolveBrandYinWayTagline({ bilingualFirstVisit: true, t })` 读取 `BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_EN` 和 `BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_JA`。
- 新增 `src/locales/slices/first-visit-reflection-copy.json`。`scripts/write-locale-slice-index.js` 自动收集切片，`src/locales/i18n.js` 通过 `mergeLocalePack` 用切片覆盖冻结主 JSON。无需修改卡片、解析器、冻结主 JSON 或 `localeSliceModules.js`。
- 所有语言保持原有双语结构，英文主行 + 括号内日文副行：
  - `Quiet moments worth keeping.`
  - `(心に残したい、静かなひととき。)`
- 中文 Collections 对应文案 `留住值得珍藏的安静时光。` 保持原样；这张首次反思卡原本在中文下也固定显示英日双语，因此未改为显示中文。

## 验证与范围

- 新增 `src/ui/firstVisitReflectionCopy.test.js`，调用实际卡片的挂载方法，验证英日界面首次显示新文案、不再显示旧口号、双语结构及只显示一次的行为，并检查中文词典。
- 这张首次反思卡的旧口号已从渲染内容中移除。Mac 真机未验证，未标已验。
- 其他位置的残留未改：待合入 `fix/ja-quiet-line-wrap-and-marketing-ja-breaks` 负责印章和 `dailyZenQuote.js`；`src/core/saveMustardSeedSealImage.js` 第 168 行的硬编码兜底 `Walking the Yin Way. · Samatia` 属于待合入 `#30-K2`，按要求等该包合入后再清理。冻结主 JSON 的旧底稿仍保留，首次反思卡读取时已被新切片覆盖。
- 未 push、未开 PR，未改 `ISSUE_LEDGER.md`。
