---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/5173-hidden-display-override · D 批第 7、8、9 项

本支修 5173 批量测试 **D 组第 7、8、9 项**：元素标了 `hidden`，但自身样式写了 `display:flex`，盖过浏览器默认的 `[hidden] { display: none }`，所以仍然画出来。三项同一根因，放在同一支。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop `d74ee7a4`（#2101 合并）。

## 改动

| 项 | 文件 | 改动 |
|---|---|---|
| 7 | `src/ui/GuidedMeditationUI.js` | 加 `.guided-meditation__list[hidden]`、`.guided-meditation__prestart[hidden]`、`.guided-meditation__player[hidden]` → `display: none !important`。选课后列表不再和开场提示 / 播放页叠在一起；没 hidden 时仍按原来的 `display:flex` 显示。 |
| 8 | `src/ui/FocusCoinsPanelUI.js` | 加 `.yin-coin-panel__detail[hidden] { display: none !important; }`，第一次打开时详情层不再盖住标题和列表；打开藏品详情时仍显示。`open()` 另外清掉 `pointer-events`、`right`、`bottom`、`inset` 内联样式，让关闭后再打开的面板回到样式表原来的（宽屏右侧）位置，并且可以点击。 |
| 9 | `src/ui/ConfideToYinUI.js` | 加 `.confide-to-yin__memory-consent-actions[hidden] { display: none !important; }`，Thought Drop 保存 / 选择后 hidden 的 Keep / Not now 真正消失。 |

## 测试

新增 `e2e/hidden-display-5173.spec.js`，在 Chromium 里直接挂载这三个组件，断言 hidden 时的**计算样式** `display` 为 `none`，未 hidden 时仍显示：

- #7：列表页、开场提示、播放页三种状态下，hidden 的那两屏 `display:none`，当前屏仍显示。
- #8：第一次打开时详情层 `display:none`，标题处 `elementFromPoint` 不被详情层盖住；打开详情时详情层为 `flex`；模拟拖动留下 `right/bottom:auto` 和空闲隐藏留下的 `pointer-events:none !important` 并移出 DOM，关闭后再打开，面板在视口内、回到第一次打开的位置、`pointer-events` 不为 none、点得到，关闭按钮可点击。
- #9：Keep / Not now 行未 hidden 时 `flex`，hidden 后 `display:none`，两个按钮不可见。

结果：修复后 3/3 通过；把三个源文件换回基线后 3/3 失败（hidden 时仍是 `flex`；#8 标题被详情层盖住，重开后 `pointer-events` 为 none）。相关单测 `FocusCoinsPanelUI.test.js`、`GuidedMeditationUI.test.js`、`ConfideToYinUI.consent.test.js` 19/19 通过。没有跑全量测试或全量 E2E。

该 spec 直接加载源码模块，需要 Vite 开发服务器；默认 Playwright 配置用的是构建后的静态服务器，所以这次是另起 Vite（端口 5217）并用临时配置跑的，没有接进默认 e2e 配置。

## 未做 / 待确认

- 没有做人工手测。
- 第 29 项（答非所问）、Local AI 未动。
- 声音面板、FiveMomentsCompassUI 未动。
