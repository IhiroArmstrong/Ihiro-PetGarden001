---
ledger: 全仓清理残留旧口号 / 旧标语（Walking the Yin Way / 寅の道を歩む / 體驗寅之道）
kind: fix
status: 待合入
updated: 2026-12-29
---

# 全仓清理残留旧口号（2026-12-29，Asia/Shanghai）

分支 `fix/replace-remaining-old-slogans-repo-wide`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 动手前全仓检索

在 `focus-tiger/src`（并旁查 `index.html`、`desktop/`、`cloud/`、`marketing-site/`）检索 `Yin's Way` / `Yin Way` / `Walking the Yin Way` / `寅の道` / `寅之道` / `體驗寅`，以及旧顶栏副标 `A quiet space for clarity and inner growth.`。

已合入口径：

- 首页顶栏品牌副标（`HOME_TOPBAR_BRAND_TAGLINE`）：EN `Calm Mind. Clear Thinking. Better Creation.` / JA `静かな心。澄んだ思考。よりよい創造。` / ZH `心静。思明。更好的创造。`
- 旧 `Walking the Yin Way` 系列（珍藏副标、首次反思卡、印章页脚）在 #2914、#2917 及 Collections 修复中已统一替换为：EN `Quiet moments worth keeping.` / JA `心に残したい、静かなひととき。` / ZH `留住值得珍藏的安静时光。`（印章与珍藏页脚后接 ` · Samatia`）。本刀沿用这一已合入的印章口径，不把印章改成顶栏那句，以免同一张导出图出现两种页脚。

## 命中分类

- 可修：`src/core/saveMustardSeedSealImage.js` 第 168 行，直接调用 `renderMustardSeedSealCanvas` 且未传 `footer` 时的硬编码兜底 `Walking the Yin Way. · Samatia`。正式保存路径与社交分享路径都传入 `resolveBrandYinWaySeal`，不受影响；只有省略 footer 的直接渲染会画出旧口号。
- 冻结主 JSON（不改）：`src/locales/{en,zh,ja}.json` 的 `BRAND_YIN_WAY_TAGLINE`、`BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_EN`、`BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_JA`、`BRAND_YIN_WAY_SEAL` 仍是旧底稿。重新生成切片索引后，合并词典三语均已是新文案（切片覆盖）。`BRAND_YIN_WAY_SEAL` 另由 `brandYinWaySeal.js` 直接读取 `brand-seal-copy.json`，并把旧译文映射到新印章。无需新增覆盖切片。
- 待推包 / 禁改文件：检索未命中 `GrowthJourneyDetailUI.js`、`localStateKeys*`、`localBackupStorageRegistry.js`，以及 `/workspace/next-batch-bundles/*.gate.json` 列出的待推文件。
- 合法保留：`src/core/brandYinWaySeal.js` 第 24–29 行是识别旧印章译文的映射表，用来把旧文案换成新印章，不是对外展示。各 `*.test.js` 中的旧口号是夹具或防回归断言。`marketing-site/README.md` 是历史说明，官网页面本身的防回归测试断言旧标语已消失。

## 修改

- `saveMustardSeedSealImage.js`：兜底改为 `getDefaultBrandYinWaySeal(opts.locale || getLocale())`，与 `dailyZenQuote.js` 的做法一致。显式传入的 `footer` 保持不变。
- `dailyZenQuote.js` 已在 #2917 改为同一默认印章，本刀未再改。
- 新增 `src/core/remainingLegacySloganSweep.test.js`：扫描 `src` 运行时源码（排除测试、冻结主 JSON、旧印章映射表），确认没有残留旧口号；并锁定三语默认印章。
- `saveMustardSeedSealImage.test.js` 新增：省略 footer 时 EN/JA/ZH 默认页脚为新印章且不含旧口号；显式 footer 不被改写。原有断言保留。

## 状态

- 源码兜底已替换。未做浏览器实拍，未标已验。
