ledger: T151-K2c Quiet Wisdom 静态壁纸预览与设置卡片 UI 组件（纯新增）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T151-K2c Quiet Wisdom 静态壁纸预览与设置卡片（2026-12-29，Asia/Shanghai）

分支 `feat/t151-k2c-quiet-wisdom-wallpaper-card-ui`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增 4 个文件，未修改任何已有文件。卡片尚未挂载到任何页面，接入设置面板或桌面壁纸桥接留给后续刀。未标已验。

## 新增文件

- `focus-tiger/src/ui/QuietWisdomWallpaperCardUI.js`：`createQuietWisdomWallpaperCardUI(container, options)`，支持 `update`、`setLocale`、`getSnapshot`、`apply`、`reveal`、`reset`、`destroy`。同一容器重复创建会先销毁旧实例并移除旧监听。
- `focus-tiger/src/ui/QuietWisdomWallpaperCardUI.test.js`：定向单元测试。
- `focus-tiger/src/locales/slices/quiet-wisdom-wallpaper-card.json`：EN / JA / ZH 独立文案，键前缀 `QUIET_WISDOM_WALLPAPER_CARD_`。
- `focus-tiger/docs/issue-entries/feat-t151-k2c-quiet-wisdom-wallpaper-card-ui.md`：本记录。

## 组件契约

- 预览：16:10 暖宣纸画面，显示智慧语句（未提供时用本地化默认句）和一行淡色署名（默认沿用已拍板口号的 EN / JA / ZH 译文；传入空字符串可隐藏）。
- 预设：纸色 `warm-rice` / `morning-mist` / `soft-parchment`，留白 `generous` / `balanced` / `compact`。默认 `warm-rice` + `balanced`。点击预设立即更新预览。基线 `a65f34e93` 上没有 `src/core/quietWisdomWallpaper/`，因此预设为本组件自带。
- 输入：`quote`（别名 `text` / `wisdom` / `wisdomLine`）、`attribution`（别名 `tagline`）、`showAttribution`、`palette`、`margin`、`locale`、`getLocale` / `localeResolver`、自定义 `t(key, params)`。
- 动作回调交给调用方：`onApplyWallpaper(payload)`、`onRevealInFinder(payload)`、`onResetDefault(payload)`。未提供前两者时，依次安全调用 `window.desktopShell?.applyQuietWisdomWallpaper?.(payload)`，以及 `revealQuietWisdomWallpaperInFinder` 或 `revealInFinder`。
- payload：`{ action, palette, margin, quote, attribution, locale, aspectRatio: '16:10' }`。本组件不生成 PNG；若后续桌面桥接需要 PNG，由接线方根据该选择渲染。
- Web 环境、桌面接口缺失、返回失败或抛错时，只显示温和的本地化提示，不暴露原始错误或堆栈。执行期间按钮禁用并显示进行中文案，忽略重复点击。
- 「恢复默认」先把预览恢复为默认纸色与留白，再通知 `onResetDefault`（如有）。

## 视觉与边界

- 暖宣纸 / 暖米毛玻璃卡片。按钮复用 `buttonStyles.js`：主按钮暖赭金渐变，次按钮与预设选项为暖米毛玻璃。按钮不用 `title` 属性，使用 `aria-label`。卡片为行内设置卡，不使用 `position: fixed`。
- 所有动态文本使用 `textContent`。不读写 `localStorage`，不登记新键，不请求云端。
- 英文文案不含宗教词，不含 Badge。
- 未改 `src/core/appleWidget/*`、`src/core/quietWisdomWallpaper/*`、`QuietMomentsAndFocusToastUI*`、`GrowthJourneyDetailUI.js`、`OnboardingHintsUI.js`、`ConfideToYinUI.js`、`FocusCirclePanelUI.js`、`GrowthPortfolioPreviewUI.js`、`QuietWisdomCardModalUI.js`、`localStateKeys*`、`desktop/*`、`index.html`、`src/main.js`、冻结主语言 JSON 与 `localeSliceModules.js`。

## 验证

- 见回报：双 Node 定向单测、`check:bundle-prepush`、`test:smoke`、`bundle:pack` 与隔离 `bundle:verify`。
