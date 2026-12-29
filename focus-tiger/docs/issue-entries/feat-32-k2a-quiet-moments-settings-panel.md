---
ledger: "#32-K2a Your Quiet Moments · 设置面板组件"
kind: progress
status: 跟进中
updated: 2026-12-29
---

# #32-K2a Your Quiet Moments 设置面板（2026-12-29，Asia/Shanghai）

分支 `feat/32-k2a-quiet-moments-settings-panel`，基线 `origin/develop` @ `5802dffb3645b62e308c42aa5e6b2b55e8598464`。纯新增 4 个文件，未修改已有文件。未标已验。

## 原始需求对照

需求原文：「**`#32-K2a`（`Your Quiet Moments` 设置面板组件，不改现有提醒面板、不登记存储键）**」。展示 6 条情境：Before Work、After a Meeting、After a Long Stretch、After Work、Weekend Morning、Before Sleep。支持开关、工作日/周末，以及 After a Long Stretch 的 60/90 分钟选择。After a Meeting 提供复制 `samatia://practice?start=grounding` 的入口说明，以及 `.ics` 说明。本刀只做界面和回调，不真正写日历。通过回调把用户选择交给调用方，默认不读写 `localStorage`，不登记新键。

以上内容已由本内联面板实现；正式设置页尚未挂载。

## 新增文件

- `focus-tiger/src/ui/QuietMomentsPreferenceUI.js`
- `focus-tiger/src/ui/QuietMomentsPreferenceUI.test.js`
- `focus-tiger/src/locales/slices/quiet-moments-settings.json`：EN / JA / ZH，独立前缀 `QUIET_MOMENTS_SETTINGS_`。
- `focus-tiger/docs/issue-entries/feat-32-k2a-quiet-moments-settings-panel.md`

## 挂载接口

`createQuietMomentsPreferenceUI(container, { initialState, locale, onChange, ... })` 返回 `root`、`mount`、`update`、`setLocale`、`getPreferences`、`destroy`。

- `initialState` 可直接传入 #32-K1a 的 store 状态。日期字段沿用 `days: weekdays | weekends | everyday`，长时使用阈值沿用顶层 `longStretchThresholdMinutes`。
- `onChange(preferences, change)`：`change.type === 'moment'` 时，将 `change.id`、`change.patch` 交给 `store.updateMoment`；`change.type === 'longStretchThreshold'` 时，将 `change.minutes` 交给 `store.setLongStretchThreshold`。回调返回 `false` 或抛错时，面板恢复之前的选择。
- 也可使用 `onUpdateMoment(id, patch)` 与 `onLongStretchThresholdChange(minutes)`；与 `onChange` 同时提供时都会收到通知，持久化时只应接其中一种。
- `onCopyDeepLink(url, detail)` 由调用方负责复制；未提供时写入剪贴板，失败则提示手动复制。
- `onIcsGuidance(detail)` 在展开日历说明时触发。仅当调用方提供 `onRequestIcsExport(detail)` 时显示准备日历文件的按钮。面板本身不生成或下载日历文件，不请求日历权限。
- `onDone(preferences)` 为可选完成回调。
- 语言由调用方传 `locale` 或调用 `setLocale`；未传时读取文档语言，默认英文。

## 样式与边界

- 暖米毛玻璃内联面板，按钮复用 `buttonStyles.js`。不创建遮罩或弹层。
- 不读写浏览器存储，不新增存储键，不依赖尚未合入的 #32-K1a 文件。
- 未改现有提醒面板、`desktop/*`、存储登记、冻结主 JSON、`localeSliceModules.js` 和 `quiet-moments.json`。

## 验证

- Node v24.24.0 与 v20.20.2：本组件单测、`jaCopyGuards`、`enUiNonReligiousCopyGuard` 合计各 26/26 通过（其中本组件 13 项）。
- 隔离浏览器预览：EN / JA / ZH，宽 860px 与 390px，未发现横向溢出或页面错误；复制、日历说明与 90 分钟选择可操作。
- 预览结论：按钮配色与暖米卡片一致，三语控件可读，当前独立效果可接受；展开日历说明后整面板约 1100–1200px 高，正式挂载时需要所在设置区域可滚动。窄屏预览首版发现双列过窄，已改为按容器宽度切换为单列。

## 剩余事项

#32-K1a 合入后，由后续接线将本面板挂载到正式设置页，并决定持久化键登记。本项状态为跟进中；合入后仍需反向核对，未进行人工验收。
