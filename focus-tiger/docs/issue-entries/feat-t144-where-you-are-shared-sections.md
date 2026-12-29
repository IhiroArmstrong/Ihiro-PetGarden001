---
ledger: T144 Where you are 同源 3 分区 + 首页左栏瘦身 + A quiet reflection 零裁切
kind: progress
status: 待合入
updated: 2026-12-29
---

# T144 Where you are shared sections（2026-12-29，Asia/Shanghai）

分支 `feat/t144-where-you-are-shared-sections`，基线 `origin/develop` @ `402da43371ac8bbd3542832615769e1c3913d692`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。不 push、不开 PR。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/ui/GrowthJourneyDetailUI.js` | 左栏与完整面板同源三分区：This week 一行、Your focus + 莲花池、Goals & notes 入口；完整面板 `?` 提示收纳 not-a-level 说明，Goals & Notes 拆成三张子卡 |
| `focus-tiger/src/ui/homeLayoutV2JourneyMenu.js` | 菜单 Practice Paper 打开同一完整面板并定位 Practice Papers |
| `focus-tiger/src/ui/homeV2LeftQuietReflectionMount.js` | 展开态按视口上限收住，避免压到 First steps，并留底边距 |
| `focus-tiger/src/locales/slices/t144-where-you-are-shared-sections.json` | 新增三语文案 |
| `focus-tiger/src/ui/t144WhereYouAreSharedSections.test.js` | 新增契约单测 |
| `focus-tiger/src/ui/growthJourneyDetailRhythm.test.js` | 同步 T144 左栏契约 |
| `focus-tiger/src/ui/homeV2WhereCardBottomClip.test.js` | 同步 T144 左栏契约 |
| `focus-tiger/src/ui/t136K1bLeftRailQuietReflection.test.js` | 同步展开态高度上限 |

## 行为

- 首页左栏取消原地展开的 Goals / notebook / papers 抽屉，底部改为 `Goals & notes →`，打开同源完整 `Where you are` 面板并定位 Goals。
- 左栏 This week 把 7 天小方块和累计静坐时长合成一行；0 朵莲花时莲花行高度为 0；左栏不再显示 “This is not a level...” 三行说明。
- 完整面板保留目标、笔记、练习纸及本地笔记的原有数据和操作，分成 Practice Goals、Personal Notes、Practice Papers 三张有边框子卡。
