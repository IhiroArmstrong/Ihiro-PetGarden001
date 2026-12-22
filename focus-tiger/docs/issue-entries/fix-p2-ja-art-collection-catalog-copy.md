---
ledger: ja 下 Art Collection 4 张套装卡名称与说明漏翻为英文
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-ja-art-collection-catalog-copy · ja 下「寅の芸術コレクション」4 张套装卡名称与说明补齐日文

分支 `fix/p2-ja-art-collection-catalog-copy`，基线 `origin/develop` `205b6b402`。本片不改 `ISSUE_LEDGER.md` 已有行，不标已验。只出 `.bundle`，未 push、未开 PR。

## 根因

`Phase JA-Sweep` 在 ja 下展开右侧抽屉并打开 Art Collection 面板，面板标题、购买/关闭按钮均为日文，但 4 张套装卡的名称与说明整段是英文（`Celadon relief five`、`Cizhou red-green five`、`Ge crackle five (I)`、`Ge crackle five (II)`）。

- `src/ui/ArtCollectionPanelUI.js` 用 `artSheetName(locale, row)` / `artSheetStory(locale, row)` 渲染套装卡。
- 这两个函数在 `src/core/artCollectionCatalog.js` 里只区分 `zh` 与「其余」：`locale === 'zh' ? …Zh : …En`，所以 ja 一律落到英文。
- 数据源 `src/core/artEditionCatalog.js` 的 4 套及其各 5 件只有 `nameEn/nameZh`、`storyEn/storyZh`，没有日文字段。
- 另外，购买后保存「选中的一件」卡片时，`name: artSheetName(getLocale(), sheet)` 取的是套内单件名称，ja 下同样会是英文。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/core/artEditionCatalog.js` | 4 套各新增 `nameJa` / `storyJa`；`editionSheet()` 新增 `nameJa` / `storyJa` 参数，20 件单件各补日文名称与说明。`nameEn/nameZh/storyEn/storyZh` 一字未改。`TEA_GIFT_ART`（请茶礼物，TipJar 面板，非 Art Collection）未动。 |
| `focus-tiger/src/core/artCollectionCatalog.js` | `artSheetName` / `artSheetStory`：`zh` 仍返回中文；locale 以 `ja` 开头且该行有非空日文字段时返回日文；其余（含没有日文字段的旧 `ART_COLLECTION_SHEETS` 行）仍回落英文。en / zh 行为不变。 |
| `focus-tiger/src/core/artCollectionCatalog.ja.test.js` | 新增回归单测。 |

未改 `localeSliceModules.js`、任何 locale JSON、`ArtCollectionPanelUI.js`。

## 日文文案

| 套装 id | nameEn | nameJa | storyJa |
|---|---|---|---|
| celadon-relief-five | Celadon relief five | 青磁浮彫の五器 | 浮彫を施した器を五つ、ひと組で。この版は100組を記したところで、それ以上は加えません。 |
| cizhou-red-green-five | Cizhou red-green five | 磁州窯紅緑彩の五器 | 紅と緑で彩った磁州窯の器を五つ、ひと組で。この版は100組を記したところで、それ以上は加えません。 |
| ge-crackle-1010-g1 | Ge crackle five (I) | 哥窯貫入の五器（壱） | 貫入の入った哥窯の器を五つ、組・壱としてひと組で。この版は100組を記したところで、それ以上は加えません。 |
| ge-crackle-1010-g2 | Ge crackle five (II) | 哥窯貫入の五器（弐） | 貫入の入った哥窯の器を五つ、組・弐としてひと組で。この版は100組を記したところで、それ以上は加えません。 |

套内 20 件单件的日文名称与说明见 `artEditionCatalog.js`（用于保存选中一件时的卡片名称）。

## 验证

- 新增 `src/core/artCollectionCatalog.ja.test.js`：9/9 通过（ja 与 ja-JP 下 4 套名称/说明含日文字符、无英文单词、不等于英文回落；套内 20 件同样为日文；en / zh 仍为原英文 / 中文；es/de/fr 等仍回落英文；无日文字段的旧行 ja 下仍回落英文）。
- 相关既有单测：`yinArtCollection.test.js`、`artCollectionHdParallelListContract.test.js`、`jaCopyGuards.test.js` 合计 22/22 通过；`artCollectionPurchase.test.js` 在临时软链 `public/ui` 后 6/6 通过（轻量 worktree 默认不检出 `public/ui`，首次失败仅为目录缺失 ENOENT，与本刀改动无关；软链已删除）。
- `npm run check:bundle-prepush`：8/8 通过（check:test-weakening、docs:check、tasks:check、audit:b1-architecture-gate、check:z-index、test:jaCopyGuards、test:samatiaUserFacingResidualScan、test:glassGrowthOverlayCardRegistry）。
- 未跑浏览器模拟点击；ja 面板实拍复核待后续安排。模拟测试 ≠ 人工已验。
