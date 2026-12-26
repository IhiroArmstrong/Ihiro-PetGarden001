---
ledger: F-152 / T102 Mac 菜单栏显示今日已坐：将冻结 PR #1898 移植到当前 develop
kind: feature
status: 待合入
updated: 2026-12-26
---

# T102 菜单栏今日已坐移植（2026-12-26，Asia/Shanghai）

分支 `feat/t102-tray-today-sat-r1`。本分支替代此前冻结的 PR `#1898`（`a526b6464`，feat(T102): show today's sat minutes in the Mac menu bar）。Armstrong 已拍板把 #1898（F-152 / T102）拉回首包，解除原「首包发出前不得合 develop」冻结。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 移植

从 `a526b6464` 单提交 cherry-pick 到当前 `origin/develop`。保留原功能与原单测断言：

- Mac 菜单栏在今日已有坐下分钟时显示如 `12m`；托盘菜单增加「今日已坐」行，点击只唤起主窗。
- Preferences 开关默认开；关掉后数字消失。跨日归零。不显示连续天数。
- 渲染层经 `desktop:tray-today-sat-set` 把本机当日分钟与开关快照送到主进程。

## 冲突处理

- `NarrowIdleShell.js` / `WideIdleMoreMenu.js`：保留后来加入的 `signedInEmail`、`mindflowNebulaAvailable`，并加入 `trayTodaySatAvailable`。宽屏菜单行继续用后来的 `rowStorage`，同时传入 `trayTodaySatOn`。
- `secondaryMenuRowRender.js`：保留后来的 `labelText` 展示，并解构 `trayTodaySatOn`。
- `localStateKeys.test.js`：保留后来新增的模块键，并追加 `TRAY_TODAY_SAT_ENABLED_KEY`。
- `desktop/main.js`：`product-locale-set` 是 PR 基线之后新增的托盘刷新点。改为 `applyTrayChrome()`，避免切换产品语言时丢掉今日已坐行。今日已坐的 tooltip / 菜单文案改用与托盘菜单相同的 `resolveTrayMenuLocale({ productLocale, appLocale })`。
- `localeSliceModules.js`：现为生成文件且不进功能提交。只新增 `src/locales/slices/tray-today-sat.json`，由 `locale:slices` 在本地生成索引，不提交 `localeSliceModules.js`。
- 机器块文档 `kb-live-entry-registry.md`、`kb-live-gap-audit.md`、`MENU_CHROME_CENSUS.md` 按当前 develop 重新生成/对齐，只加入 `tray-today-sat`，不回退一个月来的新行。`entry-signal-native-title-baseline.json` 的行号冲突保留当前 develop 基线，再按门禁结果决定是否只需更新行号。

## 验收

定向单测、文档门禁与 `bundle:pack` 结果见打包回执。真机 Mac 菜单栏验收待跑，未标已验。
