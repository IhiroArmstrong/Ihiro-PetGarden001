---
ledger: SCENARIO_TESTS Phase 2 · 第 8 批 · P2 · 新用户打开 Yin's Collections 标签栏上方出现带边框空白框（内含 2 颗空白药丸按钮）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-yin-collections-hidden-bridge

状态：**跟进中**（未标已验；本刀只跑纯单测，未开 Vite / Chromium，单测 ≠ 人工验收）。基线 `origin/develop` `98d1a9b76`。未改 `ISSUE_LEDGER.md`、`TEST_TRACKER.md`，未动 `src/main.js`。

## 根因
- `ui/FocusCoinsPanelUI.js` 构造时 `this.artBridge.hidden = true`，`_presentArtBridge()` 在 `shouldShowArtBridge` 为假（新用户、无解锁画作）时也保持 `hidden = true`，逻辑本身正确。
- 但注入样式表后段的 `.yin-coin-panel__art-bridge { display: flex; … }` 是作者样式，优先级高于浏览器默认的 `[hidden] { display: none }`，所以 `hidden` 属性失效，空白的桥接框（带边框、内含文案为空的 Open / Dismiss 两颗药丸按钮）显示在标签栏上方。
- 同面板此前已有同类先例：`.yin-coin-panel[hidden]`、`.yin-coin-panel__detail[hidden]`（5173 D #8）、`.yin-coin-panel__tab-pane[hidden]` 都已补 `display: none !important`，唯独 art-bridge 漏了。

## 改法
- 新增 `.yin-coin-panel__art-bridge[hidden] { display: none !important; }`；有解锁画作、桥接应显示时 `hidden = false`，仍按 `display: flex` 正常显示。

## 同面板 `[hidden]` 静检
- 逐一核对 JS 中通过 `.hidden = …` 控制显隐的元素：`root`、`detail`、`tab-pane` 已有守卫；`empty`、`gap`、`scroll-title`（gift art 标题）、`list`（gift art 列表）、`detail-img`、`img` 没有作者 `display` 规则，原生 `[hidden]` 生效。
- 发现 1 处同类隐患：`.yin-coin-panel__ceremonial` 设了 `display: flex`，JS 用 `ceremonial.hidden` 控制显隐，没有 `[hidden]` 守卫。它平时 `opacity: 0`，看不见，但仍占布局（padding + 边框），会在面板底部留下一块空白。一并补 `.yin-coin-panel__ceremonial[hidden] { display: none !important; }`。

## 定向单测
- `src/ui/FocusCoinsPanelUI.test.js` 新增 2 条：
  1. art-bridge 初始 `hidden = true`；`_presentArtBridge()` 不显示时保持隐藏、显示路径仍 `hidden = false`；样式含 `.yin-coin-panel__art-bridge[hidden] { display: none !important; }`。
  2. 静态级联检查：面板内所有经 `.hidden` 切换的元素（root / detail / tab-pane / art-bridge / ceremonial）若有作者 `display` 规则，必须带 `[hidden] { display: none }` 守卫。
- 把基线版本的 `FocusCoinsPanelUI.js` 代入运行，新增 2 条均失败；修复后 `FocusCoinsPanelUI.test.js` 19/19 通过。
