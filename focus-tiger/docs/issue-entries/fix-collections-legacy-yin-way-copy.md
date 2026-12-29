---
ledger: T68 P2 · Yin's Collections 弹窗头部残留旧口号 "Walking the Yin Way?"
kind: fix
status: 待合入
updated: 2026-12-29
---

# 清理 Yin's Collections 旧口号残留（2026-12-29，Asia/Shanghai）

分支 `fix/collections-legacy-yin-way-copy`，基线 `origin/develop` @ `aa6ff1768b33927afe32dfe167f62b506d55ec4c`。不改 `ISSUE_LEDGER.md`。未标已验，待验收。

## 现象与改动

Testie 在 T68 复测中发现 `Yin's Collections` 弹窗头部仍显示 `"Walking the Yin Way?"`。`FocusCoinsPanelUI.js` 通过 `BRAND_YIN_WAY_TAGLINE` 渲染该副标题，原值位于冻结主 locale 文件。

新增独立三语切片 `focus-tiger/src/locales/slices/collections-legacy-yin-way-copy.json`。`mergeLocalePack` 先载入基础词典，再合并切片，因此新切片覆盖冻结值。

| 位置 | 语言 | 旧文案 | 新文案 |
|---|---|---|---|
| 弹窗头部 `BRAND_YIN_WAY_TAGLINE` | EN | Walking the Yin Way? | Quiet moments worth keeping. |
| 弹窗头部 `BRAND_YIN_WAY_TAGLINE` | JA | 寅の道を歩む？ | 心に残したい、静かなひととき。 |
| 弹窗头部 `BRAND_YIN_WAY_TAGLINE` | ZH | 體驗寅之道嗎？ | 留住值得珍藏的安静时光。 |
| 弹窗内保存图片的页脚 `YIN_COIN_PIECE_CARD_FOOTER` | EN | Walking the Yin Way. · Samatia | Quiet moments worth keeping. · Samatia |
| 弹窗内保存图片的页脚 `YIN_COIN_PIECE_CARD_FOOTER` | JA | 寅の道を歩む。 · Samatia | 心に残したい、静かなひととき。 · Samatia |
| 弹窗内保存图片的页脚 `YIN_COIN_PIECE_CARD_FOOTER` | ZH | 體驗寅之道。 · Samatia | 留住值得珍藏的安静时光。 · Samatia |

面板本身显示的其他文案没有相同旧口号。弹窗内「Save image」导出的图片页脚仍带旧口号，因此仅将 `collectionPieceCard.js` 改为使用珍藏专用页脚键。

## 未改动范围

- 冻结主 JSON、生成的 `localeSliceModules.js`、Help Center / KB、品牌名 `Yin's Sanctuary` 和免责声明保持不变。
- 其他界面仍保留旧口号，不在本次 Collections 范围内：首次反思卡片的 `BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_EN` / `BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_JA`，以及其他导出界面共用的 `BRAND_YIN_WAY_SEAL`（`samatia-display-name.json`）。后者涉及在途 Batch 31 文件，留待后续处理。

## 测试

更新 `FocusCoinsPanelUI.test.js` 和 `collectionPieceCard.test.js`，新增 `collectionsLegacyYinWayCopy.test.js`，验证三语合并结果、面板头部渲染和导出图片页脚。
