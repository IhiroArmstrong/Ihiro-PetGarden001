---
ledger: T130-K2 Quiet Room 案头静物首页挂载
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t130-k2-quiet-room-desk-ornaments-home-mount

分支 `feat/t130-k2-quiet-room-desk-ornaments-home-mount`，基线 `origin/develop` @ `9f6eef9b9`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 本支改动（仅 4 个文件）

- 新增 `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.js`：沿用 `#2786` `threeBreathsQuickSessionBootstrap.js` 的独立模块自启动模式，由 `index.html` 单独加载，不改 `main.js`。
  - 幂等挂载 `appendQuietRoomDeskOrnaments`：优先挂进首页舞台 `#ft-home-v2-center-stage`，舞台尚未生成时先挂 `#app`，舞台出现后移入舞台；舞台 / `#app` 都未就绪时用只观察 childList 的 MutationObserver 等待。创建覆层期间有重入保护；宿主观察器只在宿主缺失或舞台新出现时反应，覆层自身重绘不会触发刷新循环。同一 document 重复调用返回同一个句柄。
  - 昼夜同步：跟随 `#ft-zen-space-backdrop` 的 `data-circadian-period`（T125）；`data-follow-daylight="false"` 时固定为中性 `midday` 底光，重新开启跟随后恢复读取 DOM 时段 / 本地时钟。属性变化由观察器同步，另有 10 分钟轻量定时校准（与 T125 检查间隔一致）和 `storage` 事件同步。
  - 语言切换：订阅 `onLocaleChange`，刷新槽位文案并更新区域 `aria-label`。
  - 不遮挡：覆层根节点 `pointer-events: none`、`position: absolute`、`z-index: 1`，位于舞台层叠上下文（z1）内，低于 `#sprite-overlay`(3) 与 `#ui-overlay` / dock / 弹层（≥10）；只有槽位、显隐开关与选择浮层自身接收点击（组件原有样式）。
  - 导出 `bootstrapQuietRoomDeskOrnaments(options)`，返回 `{ mounted, getElement, refresh, destroy }`；`destroy()` 移除覆层、监听、定时器与观察器，之后可重新挂载。仅在浏览器环境自动启动，Node 导入无副作用。
- `focus-tiger/index.html`：在 `threeBreathsQuickSessionBootstrap.js` 之后追加 1 行 `<script type="module" src="/src/ui/quietRoomDeskOrnamentsBootstrap.js"></script>`。
- 新增 `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.test.js`：幂等挂载、等待舞台 / 回退 `#app` / 移入舞台、昼夜与日照跟随同步、语言切换与 destroy 清理及重新挂载、不遮挡层级、index.html 接线、Node 导入无副作用。
- 本过程记录。

## 未做 / 边界

- 未改 `QuietRoomDeskOrnamentsUI.js`、`main.js`、`preload.js`、`AmbientSoundscapeUI.js`、`OnboardingHintsUI.js`、`ThreeBreathsHotkeyPreferenceUI.js`、`Z_INDEX.md`、`ja.json`。
- 未新增任何存储键；案头摆设仍使用组件默认的内存态，持久化留待后续接线。
- `src/locales/localeSliceModules.js` 为生成文件，不提交。
