---
ledger: [hidden] 被组件 display 规则覆盖，hidden 元素仍被画出来（全局守卫）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-global-hidden-attribute-guard · 全局 [hidden] 规则 + 静态守卫单测

基线：`origin/develop` `98d1a9b76`。Grokie 批复采用方案 (B)：带 3 处淡出动画例外的全局 `[hidden]` 规则 + 静态守卫单测。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md`。

## 根因

浏览器默认样式 `[hidden] { display: none }` 属于 UA 样式，任何作者样式里写了 `display: flex|grid|block|inline-flex` 的选择器都会盖过它。于是通过 `el.hidden = true` 隐藏的元素仍被画出来。实例：`Yin's Collections` 里 `.yin-coin-panel__art-bridge { display: flex }` 让新用户看到空边框和空白药丸按钮（P2，由另一支单独修）。此前 5173 D 批第 7、8、9 项也是同一根因，当时逐个补了 `[hidden] { display: none !important }`。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/styles/hidden-attribute.css` | 新增：`[hidden]:not(.focus-circle-presence):not(.focus-circle-witness):not(.quiet-together-lanterns) { display: none !important; }`，附注释说明原因与例外。 |
| `focus-tiger/index.html` | 在 `/src/styles/ja-typography.css` 之后加 1 行 `<link rel="stylesheet" href="/src/styles/hidden-attribute.css" />`，与现有 `src/styles/*.css` 的引入方式一致，Vite 会打进 dist。未改 `main.js`、`package.json`。 |
| `focus-tiger/src/ui/hiddenAttributeGuard.test.js` | 新增静态守卫单测 3 条（走常规 `npm test`）。 |
| `focus-tiger/docs/issue-entries/fix-p2-global-hidden-attribute-guard.md` | 本旁路记录。 |

### 3 处例外

以下三个 chrome 根节点在 `[hidden]` 时靠 `opacity` 过渡淡出，需要在淡出期间保持 `display: flex`，所以按类名排除：

- `.focus-circle-presence`（`src/ui/FocusCirclePresenceChrome.js`）
- `.focus-circle-witness`（`src/ui/FocusCircleWitnessChrome.js`）
- `.quiet-together-lanterns`（`src/ui/QuietTogetherLanternsChrome.js`）

### 静态守卫单测覆盖

1. `hidden-attribute.css` 存在，只有一条规则，声明 `[hidden]` → `display: none !important`，`:not()` 例外与登记清单完全一致，且已在 `index.html` 引入。
2. 每个登记的例外类仍在对应源文件里被赋为根节点类名，且 `.类名[hidden]` 仍是 `opacity: 0` 淡出、没有改成 `display: none`（防止类名改名或例外过期）。
3. 扫描 `src/` 下 `.js/.css/.html` 与 `index.html`，找出主体带 `[hidden]`、写了 `opacity: 0` 却没写 `display: none` 的规则，要求全部在登记清单内（防止新增未登记的淡出例外）。

说明：`.ft-home-begin-practice[hidden] { opacity: 0.45 }`（`WideIdleMoreMenu.js`）是半透明弱化而不是淡出，且同一文件另有 `.ft-home-begin-practice[hidden] { display: none !important }`，所以不算例外。

未改 `FocusCoinsPanelUI.js`、`OnboardingHintsUI.js`、`VoiceInputChrome.js`、`ConfideToYinUI.js`、`CustomRitualsLibraryPanelUI.js`、`GrowthJourneyDetailUI.js`、`FocusCirclePanelUI.js`。

## 未做 / 待确认

- 本刀为零浏览器任务，没有跑构建后的页面或模拟点击；全局规则对三处淡出例外和各面板显隐的实际效果待后续宽屏模拟点击确认。
- 三个例外在 hidden 时仍占布局（`display: flex` + `opacity: 0`），这是它们原有的淡出设计，本刀没有改变。
