---
ledger: "#32-K2g + T150-K1i Quiet Moments + Apple Focus 共享持久化 Store 接线与温和 Toast 运行时挂载"
kind: progress
status: 待合入
updated: 2026-12-30
---

# #32-K2g + T150-K1i 共享持久化 Store 接线与温和 Toast 运行时挂载（2026-12-30，Asia/Shanghai）

分支 `feat/wire-quiet-moments-and-apple-focus-runtime`，基线 `origin/develop` `2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

Batch 35 已合入 Preferences 挂载（#2921）、持久化适配器（#2922）、温和 Toast（#2923）、运行时桥（#2924）。此前 Preferences 与运行时各自持有会话级内存 store，设置页开关不影响运行时，Toast 也没有挂进启动链。

## 改动

- 新增 `src/core/quietMomentsAndFocusSharedStores.js`：`getSharedQuietMomentsStore()` / `getSharedFocusCompanionStore()` 各返回一个由 #2922 持久化适配器支撑的共享 store；包装写入方法，写入后通过 `subscribeSharedQuietMomentsAndFocusStores(listener)` 通知订阅者。存储键仍由适配器从 `localStateKeys.js` 读取，本文件不出现键字面量。
- `src/ui/preferencesQuietNudgeAndMacFocusMount.js`：默认 store 改为共享持久化 store；显式传入 `quietMomentsStore` / `focusCompanionStore` 时仍优先使用传入值；共享 store 创建失败时退回原内存 store。
- `src/boot/boot-quiet-moments-and-focus-runtime.js`：未注入 store 时，两个运行时默认使用共享持久化 store（注入的 store 仍优先）。这样冷启动时排队的 Apple Focus 深链也按持久化的开关状态处理。
- 新增 `src/ui/quietMomentsAndFocusBootstrap.js`：挂载 #2923 Toast（Toast 自行监听 `focus-tiger:quiet-moments-nudge` 与 `focus-tiger:apple-focus-mode`）。
  - 「开始练习」：点击正式入口 `#ft-home-begin-practice`，不可用时退回 `#btn-focus`，不接 DEV-only 钩子；Toast 自身先关闭。
  - 「稍后再说」/ 关闭：在 document 捕获阶段记录本次会话的温和退避；Apple Focus 提醒会在共享 store 中 `dismissWorkToOffPrompt`。
  - Preferences 关闭 Quiet Moments 或 Apple Focus 时，若对应提醒正在显示则收起。
  - 跟随 `onLocaleChange`，支持 `setLocale()`；`destroy()` 清理 Toast、点击监听、订阅与 `beforeunload`；重复挂载返回同一实例。
  - Web 环境无 `desktopShell` 时运行时保持安静，挂载不报错。`prefers-reduced-motion` 由 Toast 自身处理（直接移除，不做淡出）。
- `src/main.js`：在既有 import 行末追加一行 import，在 `init()` 调用之前同一行追加 `try { mountQuietMomentsAndFocusBootstrap(); } catch {}`，行数保持 7630（门禁计数 7631/7631）。挂载发生在 `index.html` 随后加载的运行时桥之前，因此 Toast 能接到冷启动深链事件。
- 新增 `src/ui/quietMomentsAndFocusBootstrap.test.js`。

## 未改

`SpriteSequencePlayer.js`、`zenSpaceBackdrop*`、`public/images/zen-backdrops/*`、`desktop/*`、`localStateKeys.js`、`index.html`、冻结主 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
