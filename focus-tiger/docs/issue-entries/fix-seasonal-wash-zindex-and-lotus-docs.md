---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/seasonal-wash-zindex-and-lotus-docs · #40 节日铺色被盖住 + 5 处文档同步

修 5173 批量测试 **#40**：Mac 宽屏 Home V2 上节日轻氛围铺色 `#seasonal-theme-wash` 肉眼看不见。另同步 5 处仍写旧口径的文档。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

## 根因

`#seasonal-theme-wash` 挂在 `#app` 内，`z-index: 0`。首页 v2 宽屏的 `#ft-home-v2-center-stage`（`z-index: 1`，不透明渐变）和左右栏（`z-index: 12`）都画在它上面，所以节日铺色被盖住；此前 Q-40 只加强了透明度，没有处理层叠。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/SeasonalThemeChromeUI.js` | 仅 `@media (min-width: 900px)` + `html[data-seasonal-theme]` + `body.ft-home-layout-v2.ft-home-v2-desktop`：铺色改为 `position: fixed`、`z-index: ${Z.CIRCLE}`（13），高于中间舞台（1）与左右栏（12），低于顶栏（14）、`#ui-overlay`（此布局为 15，节日短句 17 在其内）及各面板 / 菜单 / 弹窗。圣诞 `winter-quiet-wash` 在该布局改为偏冷的半透明淡蓝灰轻色晕。`pointer-events: none` 不变。其它布局与窄屏保持原 `z-index: 0`。 |
| `src/ui/SeasonalThemeChromeUI.wash40.test.js` | 新增：锁基础 `z-index: 0` + `pointer-events: none`，锁宽屏提升层级位于左右栏之上、overlay / 短句之下，且不 `display:none` / `visibility:hidden`。 |
| `docs/PRACTICE_PAPER.md` · `docs/SHARED_RESOURCES.md` · `docs/TEST_TRACKER.md` · `docs/user-journey/功能盘点表.md` | 莲花上限 12 朵 → 15 朵（5+5+5 三行）。 |
| `docs/TEST_TRACKER.md`（T109 刀 2 周回看行） | 周回看默认已开启，去掉「需手动开隐藏开关」旧说法，注明入口在 Thought Drop 内。状态仍为待人工测试。 |

未碰 T120 刀 1 / 刀 2 文件、`main.js`、`homeLayoutV2.js`。

## 验证

- 定向单测：`SeasonalThemeChromeUI.wash40.test.js`、`SeasonalThemeChromeUI.q40.test.js`、`seasonalTheme.test.js`、`overlaySlotArbitration.test.js`、`homeLayoutV2ChromeAndPromptsClearance.test.js` 全绿。
- `npm run docs:check`、`check:z-index`、`check:z-index-literals` 通过。
- 1280×800 `/?product=1` 对比 `seasonal=christmas&mockDate=2026-12-20&entitlementMock=subscription`：见 PR / 回报截图。模拟测试 ≠ 账本人工验收已通过。
