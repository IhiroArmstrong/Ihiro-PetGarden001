# T138-K2 · Electron 开机自启（默认关闭）+ 菜单栏托盘周末回顾极轻状态点

- 任务：T138-K2
- 分支：`feat/t138-k2-electron-login-item-and-tray-weekend-dot`
- 基线：`origin/develop` `7457918f6`
- 状态：已实现并本地验证；未 push、未开 PR、未标已验。

## 开机自启（默认关闭）

- 新增 `focus-tiger/desktop/loginItem/loginItemController.js`：
  - `getLoginItemState({ app })` 读取 `app.getLoginItemSettings()`，返回 `{ supported, openAtLogin }`；
  - `setLoginItemState({ app, openAtLogin })` 调用 `app.setLoginItemSettings({ openAtLogin: Boolean })` 后回读；
  - `attachLoginItemIpc` 注册 `desktop:login-item-get` / `desktop:login-item-set`，启动时不写登录项，因此默认保持关闭。
  - 非 Electron、缺少 API 或抛错时安全降级为 `{ supported: false, openAtLogin: false }`。
- `desktop/main.js` 接线；`desktop/preload.js` 暴露 `getLoginItem` / `setLoginItem({ openAtLogin })`。
- `desktop/package.json` `build.files` 增加 `loginItem/**/*.js` 与 `trayWeekendReview/**/*.js`，保证打包后可加载。
- 新增 `src/ui/LoginItemPreferenceUI.js`：偏好设置里注入「Launch at login」入口（沿用 T132-K2 三息入口的注入方式，放在三息快捷键行旁），打开暖米毛玻璃卡片开关。状态只以 Electron 登录项为真相源，不新增 localStorage key。Web 下开关禁用并显示「仅在桌面应用可用」。
- 由未锁定的 `src/ui/GlobalSitHotkeyPreferenceUI.js` 引入并挂载该入口，不改 `idleChromeOrchestration.js`、菜单目录或共享菜单壳。

## 托盘周末回顾状态点（为 T136 预留，零系统通知）

- 新增 `desktop/trayWeekendReview/trayWeekendReviewDot.js`：
  - 纯函数 `computeWeekendReviewTrayState({ now, lastReviewWeekKey, hasReviewedThisWeek, locale })`：仅本地周六/周日且本 ISO 周（周一起始，`YYYY-Www`，与 T136 一致）尚未记录安静回顾时 `showDot: true`。
  - 提示语：EN `A quiet moment to look back on your week` / JA `今週を静かに振り返るひととき` / ZH `周末安静回看这一周`。
  - `createTrayWeekendReviewDot` 提供 `markWeeklyReviewSeen` / `setWeekendReviewState`，IPC `desktop:tray-weekend-review-set`，preload 暴露 `setTrayWeekendReview`，供 T136 通知已回顾。状态仅在内存中。
  - `main.js` 的 `applyTrayChrome` 在既有今日静坐标题后追加极小 `•`，并在 tooltip 后追加提示语。不调用 `Notification`，不弹窗，不改托盘菜单。

## 文案

- 独立切片 `src/locales/slices/t138-k2-login-item-tray-dot.json`（EN/JA/ZH）。未改冻结 `en.json` / `ja.json` / `zh.json`，未提交 `localeSliceModules.js`。

## 验证

- 新增单测：`desktop/loginItem/loginItemController.test.js`、`desktop/trayWeekendReview/trayWeekendReviewDot.test.js`、`src/ui/LoginItemPreferenceUI.test.js`。
