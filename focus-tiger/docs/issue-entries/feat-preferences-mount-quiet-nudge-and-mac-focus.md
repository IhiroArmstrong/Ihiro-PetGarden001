---
ledger: "#32-K2d + T150-K1f 安静提醒与 Mac Focus 设置卡挂载进 Preferences"
kind: progress
status: 跟进中
updated: 2026-12-29
---

# #32-K2d + T150-K1f · 安静提醒与 Mac Focus 设置卡挂载（2026-12-29，Asia/Shanghai）

分支 `feat/preferences-mount-quiet-nudge-and-mac-focus`，基线 `origin/develop` @ `5882ab184a2f82add103419f0c0fdedd531f1df6`。未 push、未开 PR、未合入、未标已验。

## 改动

- 新增 `focus-tiger/src/ui/preferencesQuietNudgeAndMacFocusMount.js`：把已合入的 `QuietMomentsPreferenceUI.js`（#32-K2a）与 `AppleFocusCompanionPreferenceUI.js`（T150-K1d）放进同一个分组容器 `settings-quiet-moments-mac-focus-group`，顺序为 Your Quiet Moments 在前、Apple Focus 在后。
- `focus-tiger/src/ui/OnboardingHintsUI.js`：在 Settings/Preferences 面板（Privacy sheet，T149-K1 Apple Shortcuts 卡片所在处）挂载该分组，位置在 Apple Shortcuts 卡片之后、同意开关行（`ypeOptIn`）之前。`_ensurePrivacySheet` 只建一次面板，因此只挂载一次。
- 打开面板（standalone 与从 ? 卡进入）时调用 `refresh()`；语言切换时调用 `setLocale()`；`destroy()` 时销毁两张卡并移除分组。
- 新增 `focus-tiger/src/ui/preferencesQuietNudgeAndMacFocusMount.test.js`。

## 状态

- 安静提醒：接已合入的 `createQuietMomentsStore()`，默认内存适配器。卡片改动经 `onChange` 写入 `updateMoment` / `setLongStretchThreshold`；写入失败返回 false，卡片恢复原选择。
- Mac Focus：接已合入的 `createFocusCompanionStore()`，默认内存适配器。核心默认 `enabled: true`，而设置卡设计为默认关闭，因此本挂载在首次创建会话内存 store 时将其置为关闭，与卡片默认一致。开关写入 `setEnabled`，关闭提示写入 `dismissWorkToOffPrompt`。
- 两个 store 都是本模块的会话级内存实例，未登记新的 `focus-tiger.*.v1` 键，刷新或重启后回到默认。持久化留给后续登记存储键的接线。

## 异常回落

- 单张卡创建抛错时，只隐藏该卡的槽位，另一张卡和整个面板照常；下次打开面板时 `refresh()` 重试失败的那张，不会重复挂载已存在的卡。
- 挂载调用本身在 `OnboardingHintsUI` 里再包一层 try/catch。

## 边界

- 未改原有同意开关、Apple Shortcuts 卡片、Yin rapport 区块、Help Center、Backup & restore 的位置与行为。
- 未改 `main.js`、两张卡本身、`desktop/*`、Circle 文件、Confide 文件、冻结主 JSON、`localeSliceModules.js`。
- 未新增文案，沿用两张卡已有的 EN / JA / ZH 切片。未新增按钮。

## 验证

- Node v24.24.0 与 v20.20.2：新增挂载测试、两张卡原有单测、Apple Shortcuts 卡片、Yin rapport、OnboardingHints 隐私日志清除、Privacy sheet starter reflection、`enUiNonReligiousCopyGuard`、`jaCopyGuards`、`localStateKeyLiteralScan`、`glassGrowthOverlayCardRegistry`，各 91/91 通过。
- `audit:b1-architecture-gate` OK，main.js 7631/7631。
- 未做浏览器实拍；合入后仍需反向核对，未进行人工验收。
