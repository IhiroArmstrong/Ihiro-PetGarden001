---
ledger: ja 下其余只写中/英的硬编码目录文案漏翻（请茶礼物图、芥子印保存图与署名）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-ja-remaining-catalogs-copy-sweep · ja 下其余硬编码目录文案补齐日文

分支 `fix/p2-ja-remaining-catalogs-copy-sweep`，基线 `origin/develop` `205b6b402`。本片不改 `ISSUE_LEDGER.md` 已有行，不标已验。只出 `.bundle`，未 push、未开 PR。

## 扫描范围与占用核对

- 范围只限 `focus-tiger/src/`：从 `TEA_GIFT_ART` 起步，搜 `*En/*Zh` 成对字段、`zh:`/`en:` 成对键、`locale === 'zh' ? …` 等只分 zh 与其余的分支。
- 已核对 `/workspace/next-batch-bundles/` 全部 45 个 bundle（38 个散装 `.bundle` + `samatia-7-bundles-wave-a-2026-12-22.tar` 内 7 个），共 194 个占用文件。
- `TEA_GIFT_ART` 定义在 `src/core/artEditionCatalog.js`，该文件已被 `fix-p2-ja-art-collection-catalog-copy.bundle` 占用，本刀不改它，改为在调用方 `TipJarUI.js` 接线，并把日文放进新文件。
- 不碰 `localeSliceModules.js`、任何 locale JSON。

## 根因与改动

| 模块 | 根因 | 改动 |
|---|---|---|
| 请茶礼物图（Tip Jar 面板） | `src/ui/TipJarUI.js` 的 `_renderTeaGift` 用 `getLocale() === 'zh'` 只分中/英，ja 落到 `TEA_GIFT_ART` 的英文 caption / name / story。 | 新增 `src/core/teaGiftArtLocaleCopy.js`：`TEA_GIFT_ART_JA` 三条日文 + `resolveTeaGiftArtCopy(locale)`（zh→中文，ja / ja-*→日文，其余→英文）。`TipJarUI.js` 改为调用它；为保持 `btn.title` 行号基线不变，删去文件头一处空行。 |
| 芥子印 / 纪念印「保存图片」 | `src/core/saveMustardSeedSealImage.js` 的 `mustardSeedSealPoemLinesForExport` 只判 zh，ja 导出图主句是英文、副句是中文，与卡片上 ja 显示日文诗不一致；署名固定为「中文 · 英文」。 | ja / ja-* 时复用 `resolveMustardSeedPoemPresentation(verse, 'ja')`（日文主句，无 poemJa 时英文主句；英文副句）；署名在 ja 且有 `attributionJa` 时用日文。en / zh 不变。 |
| 芥子印卡片与静观档案署名 | `src/ui/MustardSeedSealCardUI.js`：芥子印场景非 zh 一律显示英文署名；静观档案用 `formatMemorialSealAttribution(entry)`，所有语言都显示「中文 · 英文」。目录里没有日文署名。 | `src/core/memorialSealDirectory.js` 与 `src/core/memorialSealCatalogCa.js` 共 17 条新增 `attributionJa`；`memorialSealEntryToVerseCase` 透传 `attributionJa`；`formatMemorialSealAttribution(entry, locale)` 新增可选 locale，不传或 en / zh 时保持原样；新增 `memorialSealLocaleIsJapanese`。卡片两处署名在 ja 下显示日文。 |

新增回归单测 `src/core/jaRemainingCatalogsCopy.test.js`。未改 `artEditionCatalog.js`、`artCollectionCatalog.js`、`localeSliceModules.js`、locale JSON。

## 日文文案

| 位置 | 英文 | 日文 |
|---|---|---|
| 请茶礼物 caption | A piece left with the tea | お茶とともに残した一枚 |
| 请茶礼物 name | Gold duck yi | 金の鴨形の匜（い） |
| 请茶礼物 story | A duck-headed pouring cup. It stays with the tea, outside every set for sale. | 鴨の頭をした注ぎ口のある器。お茶とともにあり、販売中のどの組にも入りません。 |
| 署名 | Verses of Le Wu Zhai | 楽五斎詩稿 |
| 署名 | Song Verse of Le Wu Zhai | 楽五斎七言歌行 |
| 署名 | Verses of Le Wu Zhai · 0902 | 楽五斎詩稿・0902 |
| 署名 | Chan Master Jingcen of Changsha · Song China | 長沙景岑禅師・宋 |
| 署名 | Chan Master Wumen Huikai · Song China | 無門慧開禅師・宋 |
| 署名 | Matsuo Bashō · Adapted for product EN | 松尾芭蕉 |
| 署名 | Adapted from Asai Ryōi, Ukiyo Monogatari (1661) | 浅井了意『浮世物語』（一六六一年）より |
| 署名 | Tao Yuanming · Adapted for product EN | 陶淵明 |

芥子印 5 首诗的 `poemJa` 目录里早已存在，本刀只是让导出图在 ja 下使用它。

## 扫到但未改的候选

- `src/core/artEditionCatalog.js` / `src/core/artCollectionCatalog.js`：已被上一刀 bundle 占用（且日文已在那一刀补齐）。
- `src/core/innerMirror/innerMirrorThemeTable.js`：只有 zh / en 关键词，是内部匹配词表，不面向用户展示。
- `src/core/confide/confideGoldenScriptV1.js`：评测脚本 / 语料金标，非用户界面。
- `character/companionGestureCatalog.js` 等含中文的文件：中文只在注释或调试面板标签里。
- `GROWTH_JOURNAL_ASK_BODY` 日文里夹英文 "Privacy"：在 locale 文案里，按约定等 Wave B 合入后单独处理。

## 验证

- 新增 `src/core/jaRemainingCatalogsCopy.test.js`：13/13 通过（ja 与 ja-JP 下请茶礼物三条为日文、含日文字符、无英文单词；芥子印 5 案导出主句为日文诗且含假名；17 条署名 ja 下为日文；en / zh 保持原文）。
- 相关既有单测（TipJar、teaGift、mustardSeed、memorialSeal、saveMustardSeedSealImage、MustardSeedSealCardUI 等）+ `jaCopyGuards.test.js`：临时软链 `public/ui` 后 286/286 通过（首次有 1 条因轻量 worktree 未检出 `public/ui` 而 ENOENT，与改动无关；软链已删）。
- `npm run check:bundle-prepush`：第一次 7/8，`docs:check` 的 entry-signal lint 报 `TipJarUI.js` 的 `btn.title` 行号因新增 import 下移 1 行；删去文件头一处空行后复跑 8/8 通过。
- 未跑浏览器模拟点击。模拟测试 ≠ 人工已验。
