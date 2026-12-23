---
ledger: 新用户取向引导 · 备份刀：ac8afe6c8 原版功能点取向卡 + D1–D5 二级菜单独立快照，Help Center 仅搜索可见入口「试验另外一种需求取向卡片的运行方式」
kind: progress
status: 待合入
updated: 2026-12-24
---

# 新用户取向引导 · 备份刀（2026-12-24，Asia/Shanghai）

分支 `feat/cold-start-legacy-backup-help-entry`，基线 `origin/develop` @ `ac8afe6c8`。Armstrong 2026-12-24 01:12 拍板方案 A：正式取向卡二级菜单之后改按主要流程排；在替换之前，先把 `ac8afe6c8` 原版「功能点二级菜单」取向卡完整留作备份，放进 Help Center 仅搜索可见的入口，供后续对照测试。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/core/coldStartGoalLegacyBackupSnapshot.js` | 新增 | `ac8afe6c8` 原版一级选项与 D1–D5 二级菜单的冻结快照（布局、主/次层级、Electron-only 标记、原动作描述）。不 import `coldStartGoalGate.js` / `d5JourneyMenuSsot.js`，之后正式菜单改动不影响备份 |
| `focus-tiger/src/ui/ColdStartGoalLegacyBackupTrialUI.js` | 新增 | 原版取向卡试运行弹窗：一级 → 二级、返回、只是看看、Esc / 关闭钮 / 点遮罩关闭。不写 localStorage / sessionStorage，不派发任何产品动作 |
| `focus-tiger/src/ui/coldStartGoalLegacyBackupCopy.js` | 新增 | 直接 import 新 slice 取文案，按当前语言 → en → key 兜底 |
| `focus-tiger/src/ui/coldStartGoalLegacyBackupHelpEntry.js` | 新增 | Help Center 仅搜索可见入口：匹配中英日关键词、渲染搜索结果条、说明 + 测试按钮的文章视图、启动试运行、关闭后回到该文章 |
| `focus-tiger/src/locales/slices/cold-start-goal-legacy-backup.json` | 新增 | 入口标题 / 正文 / 按钮 / 试运行提示 / 搜索关键词（en/zh/ja），以及原版取向卡全部文案的冻结副本（键名加 `CSGLB_` 前缀，不与现有片重复） |
| `focus-tiger/src/ui/HelpCenterUI.js` | 修改（2 行内改，行数不变） | 构造函数末尾调用一次 `attachColdStartLegacyBackupHelpEntry(this)`；入口在实例上包装 `_submitAsk` / `_render` / `_showIndex` / `_openArticle` / `close` |
| `focus-tiger/docs/Z_INDEX.md` | 修改（+2 行） | 登记试运行遮罩 z25 与试运行卡 z26（须高于帮助中心 17/18） |
| `focus-tiger/src/ui/coldStartGoalLegacyBackupHelpEntry.test.js` | 新增 | 20 条定向单测 |
| `focus-tiger/src/ui/coldStartLegacyBackupDom.helper.mjs` | 新增 | 测试用极简 DOM（取自 `modalOpenFocusManagement.test.js`，不引入 jsdom） |
| `focus-tiger/docs/issue-entries/feat-cold-start-legacy-backup-help-entry.md` | 新增 | 本记录 |

未改：`ColdStartGoalCardUI.js`、`coldStartGoalGate.js`、`coldStartGoalSecondaryActions.js`、`slices/help-center.json`、`localeSliceModules.js`、`main.js`、帮助目录 `helpCenterCatalog.js` / 搜索 `helpCenterAskSearch.js`。

## 行为

- 默认目录：入口不在 Help Center 主题目录、分类或情境 chip 中；搜索为空时不出现。
- 搜索：查询命中新 slice 中任一语言的标题或关键词即出现结果条（中文如「试验另外一种需求取向卡片的运行方式」「原版取向卡」，英文如「legacy orientation card」，日文如「目的選択カード」）。命中时不自动打开其它文章，保留结果列表供点选。
- 点开结果：显示标题、简短说明和测试按钮「打开原版取向卡试运行」。
- 试运行：弹出原版取向卡。D1 / D4 为主按钮 + 次要项，D2 / D3 / D5 为四项并列；Web 壳隐藏 D1 第 4 项与整个 D4；D5 与原版一样只在达到练习门槛后出现（只读判断）。「只是看看」直接关闭试运行。
- 沙盒：选任一二级项只结束试运行，不打开对应功能；不写任何存储。关闭钮、Esc、遮罩、只是看看、选二级项之后都回到 Help Center 的该备份文章。Esc 走共享 Escape 栈顶层，只关试运行，不连带关闭帮助中心。
- 语言：当前构建中 zh 仍是 draft 语言，界面只会是 en / ja；中文关键词仍可搜到，显示文案按当前界面语言（en 兜底）。zh 文案已备好。

## 测试与门禁

- 新增定向单测 `coldStartGoalLegacyBackupHelpEntry.test.js`：20/20 通过。
- 相关既有单测（HelpCenterUI / modalOpenFocusManagement / helpCenterHeaderAndChips / ColdStartGoalCardUI / coldStartGoalGate / coldStartGoalSecondaryActions / jaCopyGuards）连同新增共 73/73 通过，0 skipped。
- `npm run check:bundle-prepush -- --base ac8afe6c8`：8/8 通过。首轮因 JSDoc 类型引用造成 HelpCenterUI ↔ 入口模块假循环（B1 cycles 13/12）、试运行 `isOpen()` 触发 overlay 契约登记、关闭钮原生 title、以及 HelpCenterUI 行号位移导致 title 基线错位而失败；改为去掉类型引用、方法改名 `isTrialOpen()`、去掉 title、HelpCenterUI 接线保持原行数后全绿。
- 未跑全量单测 / E2E，未做浏览器模拟点击。
