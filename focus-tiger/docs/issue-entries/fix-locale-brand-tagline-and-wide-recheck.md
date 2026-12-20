---
ledger: 'TODO-004 · brand-human-within-tagline.json 未登记进 localeSliceModules.js；TODO-005 · IL-L68 / IL-L72 / IL-L73 宽屏复测'
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/locale-brand-tagline-and-wide-recheck

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `9e1578821`。未改 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`，未改 `main.js`。

## TODO-004 根因与改动
- `localeSliceModules.js` 虽在 `.gitignore`，但历史上已被 git 跟踪；Vite / `npm test` / postinstall 会重新生成它，所以运行时和 `npm test` 看不出问题。但直接 `node --test <file>` 或不经 Vite 的导入会读到仓库里提交的旧索引。
- `origin/develop` 上提交的索引只有 101 片，缺 `brand-human-within-tagline.json`（#2293 新增），因此 `BRAND_HUMAN_WITHIN_TAGLINE` / `WHY_SAMATIA_DECK_COVER_CONTINUE` 在该路径下不会合并进 EN/JA/ZH。
- 改动：用 `npm run locale:slices` 重新生成并提交索引（102 片，新增该切片；其后条目编号顺延）。新增定向单测 `src/locales/slices/brand-human-within-tagline.test.js`：断言切片已登记、磁盘上每个切片都已登记、EN/JA/ZH 合并后文案与切片一致。把旧索引放回去时该单测 3/3 失败，登记后 3/3 通过。

## TODO-005 宽屏复测（1440×900，/?product=1，新用户）
- IL-L68：⋯ 菜单 →「How Shall We Sit?」/「どのように坐りますか？」打开 Companion 三选，再点 ⋯，三选面板消失、菜单展开。EN 与 JA 均通过。
- IL-L72：JA 下 Begin Practice → 1 分 → 完成后进入 Reflection →「すべてスキップ」，Daily Wisdom 显示「いまを生き、月・雪・桜・紅葉を心から味わう…——浅井了意『浮世物語』・17世紀」，无夹汉语；JA 句池 14 条逐条核对均为日语（僧璨句已为「至道は難からず、ただ選好を嫌うのみ。」）。
- IL-L73：JA 下（为解锁芥子印，预置 21 天练习记录）⋯ 菜单 →「芥子・須弥」，卡片 `locale-ja-primary`，正文为日语「大鵬は九万里に翅を広げ、…芥子もまた須弥を納め足りる。」，副文为英文；目录内 poemJa 均为日语。
- 三项均无残留，未改 `dailyWisdom*` / `mustardImprint*` / `companion*`。
- 旁观（非本刀范围）：JA 首页左栏「YOUR FOCUS」「Begin / Beginning the Journey」仍为英文（增长旅程区域）。

## Rebase 到最新 origin/develop（2026-12-20 上午）
- 新基线 `origin/develop` `5bbb49192`（已合入 PR #2301 / #2305）。PR #2301 的提交 `940e8fe3c` 已在 `localeSliceModules.js` 登记 `brand-human-within-tagline.json`，并带入 `cold-start-goal-orientation.json`。
- 重放原提交 `88053bd30` 时 `localeSliceModules.js` 出现预期的机械冲突；取 develop 版本后重跑 `npm run locale:slices`，生成结果与 develop 已提交的索引完全一致（103 片，含 `brand-human-within-tagline.json` 与 `cold-start-goal-orientation.json`），因此本刀在新基线上不再改动 `localeSliceModules.js`。
- 保留定向单测 `brand-human-within-tagline.test.js`（锁住登记与 EN/JA/ZH 合并文案）与本过程记录。
