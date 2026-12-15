# #2039 · 去掉 Thought Drop 右侧被盖住的圆钮（第三轮）

## 预检

| 项 | 结论 |
|---|---|
| PR | [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) **OPEN** |
| HEAD | `a5dcfbba`（仍无 commit） |
| 推送 / 合入 | **无** |

---

## 大白话

上一轮只把右栏 `overflow: hidden` 裁掉滚动条，**没有**关掉右下角那颗老首页「语言地球」钮。  
`main.js` 在 Idle 时每帧仍会 `setFabVisible(true)`，所以 Safari 里圆钮还在、只是被右栏卡片盖住一角。  
这轮在 v2 打开时不再挂载这颗钮（JS + CSS），并顺带藏掉 `ft-sanctuary-nav-compass-fab`；顶栏齿轮放大到和 ⋯ 一样大，‹ 上补了线框小橙点。  
自动验收图用 WebKit；请你 Safari 硬刷新再对一眼。

---

## 根因（上一轮为何没执行到位）

| 层 | 事实 |
|---|---|
| 现象 | Thought Drop 右侧露出圆形阴影，像语言地球 |
| 节点 | **`#language-preference-fab`**（class **`language-pref__fab`**，宽屏 Idle 右下角地球） |
| 次要 | **`#ft-sanctuary-nav-compass-fab`**（`body.ft-wide-home-ctas` 时会 `display:flex`） |
| 上一轮做法 | 仅 `homeLayoutV2.js` 里 CSS `display:none` + 右栏 `overflow:hidden` |
| 为何不够 | [`main.js`](../src/main.js) `resyncSessionChrome` 每帧 `languagePreferenceUI.setFabVisible(Idle)` → 去掉 `hidden`，固定定位 FAB 仍参与绘制；右栏裁切**裁不到** fixed 层，只能盖住一角 |
| 本轮修复 | v2 时 `setFabVisible` 加 `!isHomeLayoutV2Enabled()`；CSS 双节点 `none` + 更高优先级压住 `HomeSanctuaryNavFanUI` |

---

## Thought Drop 右侧圆钮还在不在？

WebKit 探针（`?product=1&homeLayout=v2`，含 **706** 宽复现你截图）：

- `#language-preference-fab`：`hidden: true`，`display: none`，`getBoundingClientRect` 0×0  
- Thought Drop 右缘 `elementFromPoint` → **`ft-home-v2-skeleton-right-thought-drop`** 自身，无外来圆钮  

**结论：自动验收下已不在。Safari 请你复验。**

---

## 顶栏 / 左栏其它

- 齿轮与 ⋯：探针均为 **32×32**；‹ 有 `::after` 橙点（`#e8a04a`）  
- Where you are 文案：`.ft-home-v2-where-copy` 增加 `padding-right: 72px`，减轻与 ?/指南针叠字（你 706 截图红字）

---

## 三宽并排对照截图

目录：[home-v2-screenshots-2039-round3/](home-v2-screenshots-2039-round3/)（高 **736**，对齐你 Safari 截图）

| 宽度 | 并排 |
|---|---|
| 1121 | [compare-1121x736-v2-vs-wireframe.png](home-v2-screenshots-2039-round3/compare-1121x736-v2-vs-wireframe.png) |
| 1366 | [compare-1366x736-v2-vs-wireframe.png](home-v2-screenshots-2039-round3/compare-1366x736-v2-vs-wireframe.png) |
| 760 | [compare-760x736-v2-vs-wireframe.png](home-v2-screenshots-2039-round3/compare-760x736-v2-vs-wireframe.png) |

URL：`http://127.0.0.1:5174/?product=1&homeLayout=v2`

---

## 五区：线框 → 现状 → 还差

| 区 | 还差（相对线框） |
|---|---|
| 顶栏 | Safari 眼看 ‹ 橙点与五钮 igual；Sign in 仍胶囊 |
| 左栏 | Safari 眼看 Where 文案是否还与 ? 叠；指南针/周点已接上一轮 |
| 中间 | 未动 |
| 右栏 | **隐藏圆钮已做**；五格文案未动 |
| 底条 | 未动 |

---

## 改动文件（本轮）

- [main.js](../src/main.js) — v2 不 `setFabVisible` 语言地球  
- [homeLayoutV2.js](../src/ui/homeLayoutV2.js) — 藏 `#language-preference-fab` / `#ft-sanctuary-nav-compass-fab`  
- [homeLayoutV2DesignFreezeSkeleton.js](../src/ui/homeLayoutV2DesignFreezeSkeleton.js) — 骨架层双保险 + Where 文案右内边距  
- [homeLayoutV2TopBar.js](../src/ui/homeLayoutV2TopBar.js) — 齿轮尺寸、‹ 橙点  
- [homeLayoutV2.test.js](../src/ui/homeLayoutV2.test.js) — 断言隐藏规则存在  

单测 13 passed。

---

## 待你决定 / 待你知道

- 未 commit / 未 push / #2039 未合。  
- 请 Safari 三宽复截，重点看 Thought Drop 右外是否还有圆影。  
- **进程收尾**：5174 Vite 若仍开着，用完请关终端。
---

## Round 4（用户 Safari 仍见圆影 · 2026-12-10）

**节点不变：** `#language-preference-fab` · class `language-pref__fab`（宽屏 Idle 右下角语言地球）。与右栏同高时会在 Thought Drop 右缘露半圆。

**为何你仍能看到（除每帧 setFabVisible 外）：**

1. **Dev 目录：** 仓库根当前旁支 `fix/nightly-explore-harness-stabilize` **没有** `homeLayoutV2` 源码。若 Safari 打开的是根目录起的 `npm run dev`（常见 5173），看到的不是 #2039 worktree 的修复。
2. **正确预览：** 须在  
   `.worktrees/home-layout-design-freeze-skeleton/focus-tiger`  
   起 Vite，URL 带 `?product=1&homeLayout=v2`，并 **硬刷新**（Safari：开发 → 清空缓存）。

**本轮加的三层（未 commit）：**

| 层 | 做法 |
|---|---|
| `LanguagePreferenceUI.setFabVisible` | `isHomeLayoutV2Enabled()` 时强制不显示 |
| `suppressHomeLayoutV2IdleDockChrome()` | 每帧 + 骨架 sync：`hidden` + `display:none !important` 内联 |
| CSS | `body.ft-home-layout-v2 .language-pref__fab` 零尺寸 + clip |

**Safari 自证：** 在圆影上「检查元素」。若仍是 `language-preference-fab`，说明未加载本 worktree 构建；若已消失，圆影应在。


---

## Round 5（Safari 5174 仍见银币 · 2026-12-10）

用户 URL `http://127.0.0.1:5174/?product=1&homeLayout=v2` 确为骨架 worktree Vite。

**节点：** `#yin-coin-panel`（`data-ft-glass-card`）里的 `.yin-coin-panel__mark`（`/ui/focus-coins/yin-coin-mark.png`）。关合时 `hidden` + `display:none` 在 Safari 对 **fixed + backdrop-filter 玻璃卡** 仍可能留下一层银币合成，从 Thought Drop 右缘露出。

**本轮：** v2 且面板无 `.is-visible` 时 **从 document 卸下整张寅币卡**（并关掉内部 img）；从 ⋯ 打开 Collections 时 `open()` 再挂回。老首页（v2 关）不卸。
