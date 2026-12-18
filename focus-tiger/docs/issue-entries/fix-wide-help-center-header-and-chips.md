---
ledger: Wave 5 - D（P1 #4）1280 宽屏 Help Center Close 靠中 + 情绪标签 Tell Yin 右缘裁切
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-help-center-header-and-chips：Help Center 标题栏 Close 右上对齐 + 情绪标签自然换行不裁切

- 基线：`origin/develop`（`87faf838b6a380f737643134c88e61434076db81`）
- 改动隔离：仅改动 `focus-tiger/src/ui/HelpCenterUI.js`、新建单测 `focus-tiger/src/ui/helpCenterHeaderAndChips.test.js` 与本旁路记录；未触碰 `PracticeMarksPanelUI.js`、`WideIdleMoreMenu.js`、`NarrowIdleShell.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`ISSUE_LEDGER.md`。
- 锁定口径 / `visibilityContractRegistry.js`：无冲突；未改变 Help Center 的打开/关闭、返回索引、文章态隐藏情绪标签等显隐行为，仅调整标题栏与标签行的排版。

## 根因与改动

1. **Close 靠中**：`.help-center__header` 为 `grid-template-columns: auto 1fr auto` 三列（返回 / 标题 / Close）。索引态返回按钮 `this.backBtn.hidden = true`，不参与 grid 自动排布，标题与 Close 被依次放进第 1、2 列，Close 落在 `1fr` 列起点，紧贴标题右侧偏中。修复：显式指定 `.help-center__back { grid-column: 1 }`、`.help-center__title { grid-column: 2; min-width: 0 }`、`.help-center__close { grid-column: 3; justify-self: end }`，索引态与文章态（返回可见）下 Close 都固定在右上角。
2. **Tell Yin 被裁成 Te**：`Start from how you feel right now` 共 7 个情绪标签，`.help-center__situation-row` 原为 `flex-wrap: nowrap; overflow-x: auto`，在右侧窄栏（1280 下宽约 342px）里第 4 个标签 `Tell Yin` 被面板右缘硬裁，且桌面端横向滚动不易察觉。修复：改为 `flex-wrap: wrap; overflow-x: visible`，标签 `white-space: normal; max-width: 100%`，7 个标签全部换行完整显示。
3. 未引入任何 `z-index`。

## 本地校验

- 相关单测（`helpCenterHeaderAndChips.test.js` 新增 4 条 + `HelpCenterUI.test.js`、`helpCenterSituationNavigator.test.js`、`helpCenterBesideQuestion.test.js`、`wideSecondaryDockCss.test.js`）：27/27 通过。
- `npm run check:z-index`、`npm run check:z-index-literals`、`npm run check:z-index-tokens`：全部通过。
- `node scripts/audit-entry-signal-lint.js`、`npm run docs:check`、`npm run build`：全部通过。

## 模拟鼠标点击核图结论（`http://127.0.0.1:5206/?product=1`，2026-12-18 UTC+8）

截图目录：`/workspace/verify-wide-help-center-header-and-chips/`（`1280-*`、`375-*`、`375-ja-*` 各 6 张，均已逐张 `Read` 核图；测量数据见 `measure.json`；0 console error / 0 pageerror）。路径：点 `⚙` → 在 Preferences / Sit options 中滚动到 `Help Center` → 点 `Tell Yin` → 点 `All topics` 返回 → 点 `Close`。

测量摘要：
- `1280×800`：面板右边界 1264、内容右边界 1245，`Close` 右边界 1245（距内容右边界 0px，距面板外沿 19px = 内边距 18 + 边框 1）；标题与 Close 间距 8px，无重叠。7 个标签分 3 行完整显示，`Tell Yin` 位于第 2 行（x 903–969.3），全部在面板内，标签行 `scrollWidth 342 = clientWidth 342`。
- `375×812` 英文：`Close` 右边界 340 = 内容右边界 340；标签 `Quiet desk / Between tasks` | `One question / Tell Yin / No streak` | `Begin today / Why Samatia` 三行完整，行 `scrollWidth 305 = clientWidth 305`。
- `375×812` 日语：`閉じる` 右边界 340 = 内容右边界 340；7 个日语标签三行完整无裁切。
- 文章态（返回 `All topics` 可见）三端 Close 同样贴右；点 `Tell Yin` 正常打开对应文章「When you need somewhere quiet to put a feeling」；点 `Close` 后 `#help-center` `hidden=true`。

4 维度结论：
1. **是否发现 bug**：本刀两个问题均已修复——`Close` 从标题右侧偏中移到面板右上角，`Tell Yin` 不再被裁成 `Te`，7 个标签全部完整。未发现本刀引入的新 bug。
2. **体验问题**：`Tell Yin` 等标签、`All topics` 返回、`Close` 均可正常点击；标签改为换行后无需横向滑动即可看到全部 7 个入口。观察到 `1280×800` 在 Help Center 打开期间，「Why Samatia / A quieter desk」首次引导卡片延时弹出并把背景虚化（`1280-04`–`1280-06`），关闭 Help Center 后该卡片仍在；属既有引导流程的延时展示，不遮挡 Help Center 面板，不在本刀范围。
3. **宽窄屏 UI 排版与样式问题**：`1280×800` 与 `375×812`（英/日）标题栏均单行、Close 右对齐、与标题无碰撞；标签区换行整齐、无右缘裁切、无横向溢出。`375×812` 下 Help Center 面板底部略压到底部进度条上沿，属既有布局，不在本刀范围。
4. **总体是否可接受**：**可接受**（注：**模拟浏览器测试不等于账本人工验收已通过**，当前状态保持「跟进中」，待人工验收确认）。
