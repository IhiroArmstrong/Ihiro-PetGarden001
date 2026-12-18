---
ledger: Wave 12-F · HUD / 灯笼 / 偏好 / 锚点 UI 运行时生命周期与交互边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/hud-lanterns-prefs-anchor-ui-lifecycle-boundaries

## 本支

基线 `87faf838`。体检 10 个 UI 文件，修复 5 个文件中的明确 P1：

- `coPracticeContractMount.js`：默认 `handlers.getStorage?.() ?? globalThis.localStorage` 在浏览器禁用站点数据时读取 `localStorage` 本身抛 `SecurityError`，共修契约面板渲染中断。改为文件末尾的 `readDefaultLocalStorageOrNull()` 安全降级为 `null`（下游读取均已容忍 `null`）。
- `TipKindnessBadgesChrome.js`：构造时默认 `globalThis.localStorage` 同样抛 `SecurityError`，善意/练习徽章条初始化失败。同上安全降级。
- `QuietTogetherLanternsChrome.js`：构造时默认 `globalThis.localStorage` 同样抛 `SecurityError`，共静灯笼初始化失败。同上安全降级；title 基线行仍为第 174 行，无漂移。
- `FocusAwarenessCardUI.js`：`hide()` 淡出时先把 `this.root` 置空，淡出的 420ms 内再次 `tryShow()` 或 `hide({ immediate: true })` / `destroy()` 会清掉淡出定时器却找不到旧节点，旧卡片永久残留在 DOM（与新卡片重复，且 `main.js` 多处会话切换调用 immediate hide）。改为淡出期间保留 `this.root` 指向淡出节点，immediate hide 时移除，淡出定时器结束时若仍指向该节点再置空。
- `AlwaysOnTopPreferenceUI.js`：`openPanel()` / `refresh()` 发起的异步 `_hydrate()` 读回较慢（桌面 IPC），用户在读回前切换开关后，旧读回结果覆盖新状态，界面显示与原生窗口置顶状态相反。引入 `_toggleSeq` / `_pendingWrites`：切换后或写入未完成时丢弃过期 hydrate；较早的切换结果若已被更新的切换取代也不再写回。

未改（无明确 P0/P1）：`featurePanelHoverHelp.js`、`FocusHUD.js`、`ft-glass-hover-tip.js`、`SystemTtsPreferenceUI.js`、`ActiveRecoverAnchorUI.js`。

P2 备注：
- `featurePanelHoverHelp.js` 重复挂载时点击仍调用首次挂载的 `onOpenArticle`（`articleId` 已更新为最新）；现有调用方传入同一打开函数，暂无实际影响。
- `SystemTtsPreferenceUI.js` / `AlwaysOnTopPreferenceUI.js` 在 `document` 上注册 capture `pointerdown`，无 `destroy()`；`main.js` 中各只构造一次。
- `FocusHUD.js` 构造时订阅 `onLocaleChange` 无退订；单例。
- 白名单外：浏览器禁用站点数据时，页面启动本身仍打印「初始化失败: SecurityError」（`main.js` 更早的存储读取），属连带风险。

## 验证

- 相关单测：基线 12 文件 55/55 → 修后 13 文件 61/61（新增 `src/ui/hudLanternsPrefsAnchorUiLifecycleBoundaries.test.js` 6 条，Playwright + Vite 实测）。
- `audit:entry-signal-lint` OK（title baseline 26）；`docs:check` OK（generation-gate drift=0）；`npm run build` 通过。

## 仍须

- 人工 / 桌面验收 Always-on-top 开关快速操作；未标已验。
- 未改 `ISSUE_LEDGER.md` 已有行。
