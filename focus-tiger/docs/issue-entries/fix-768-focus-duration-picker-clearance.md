---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/768-focus-duration-picker-clearance · 平板 768×1024 时长选择卡左右边缘被首页 v2 左右栏遮切

基线：`origin/develop` `87faf838`。Wave 9-J，一分支一事。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md`。

## 根因

`#focus-duration-picker` 挂在 `#ui-overlay` 内。`#ui-overlay` 是 `position: fixed` 的层叠上下文，z-index 为 `Z.UI_OVERLAY`（10）；首页 v2 平板/桌面的左右栏 `#ft-home-v2-left` / `#ft-home-v2-right` 直接挂在 body 上，z-index 为 `Z.CLUSTER`（12）。卡片自身的 `Z.PANEL`（15）只在 `#ui-overlay` 内部生效，无法越过左右栏。

卡片宽度 `min(420px, calc(100vw - 48px))`，768×1024 下 rect `{x:174, y:692, w:420, h:236, r:594, b:928}`；平板左栏 `x:12..212`、右栏 `x:556..756`，卡片左右各被压住约 38px，提示文案被裁成 "ocus sittings..." / "...use Breat"，Focus Coins 提示左侧 "Fr" 也被遮。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/FocusDurationPickerUI.js` | 构造时注入一次样式 `#focus-duration-picker-v2-overlay-lift`：`body.ft-home-layout-v2.ft-home-v2-tablet:has(#focus-duration-picker) #ui-overlay` 与 `...ft-home-v2-desktop:has(#focus-duration-picker) #ui-overlay` 设 `z-index: ${Z.PANEL}`（15），高于左右栏（12）与 v2 顶栏（14），低于中栏 dock / 模态（16+）。选择器随卡片离开 DOM 自动失效，`#ui-overlay` 回到 z10。手机档（`ft-home-v2-phone`）不改层叠。与站内消息面板、吹花欢迎气泡的做法一致。零裸 z-index 字面量，未新增 `position: fixed`。 |
| `focus-tiger/src/ui/focusDurationPickerV2OverlayLift.test.js` | 新增回归单测 5 条。 |

未改任何其他源码文件。

## 闸门

- `node --test`：`focusDurationPickerV2OverlayLift.test.js`、`focusDurationSameAsLastHint.test.js`、`focusCoinsDurationHint.test.js`、`core/focusDuration.test.js` → 17/17 通过。
- `check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check` 全部 OK；`npm run build` 成功。

## 模拟鼠标点击实测（`/?product=1`，Playwright，dist 静态预览）

| 视口 | 时长卡 rect | overlay z（开 / 选后） | 边缘探针 | 按钮命中 |
|---|---|---|---|---|
| 768×1024 | `{x:174, y:691.9, w:420, h:236.1, r:594, b:928}` | 15 / 10 | 左右边缘 30 个采样点全部命中卡片内部，0 未命中 | 10/15/25/45 min、Leave 三点采样全部命中自身 |
| 1280×800 | `{x:430, y:467.9, w:420, h:236.1, r:850, b:704}` | 15 / 10 | 0 未命中 | 全部命中自身 |
| 375×812 | `{x:24, y:433.1, w:327, h:282.9, r:351, b:716}` | 10 / 10（手机档不提层） | 左上角内边距 3 个采样点命中 `focus-circle-witness__respond`，但截图中该处无可见元素或遮挡，卡片文案与按钮完整 | 四个时长与 Leave 全部命中自身 |

三端真实点击 `10 min` 均进入坐中（`Rise` 与暂停控件出现，左栏显示 Focusing 00:02），全程 0 console.error / 0 pageerror。

截图：`/workspace/verify-wave9j-duration/768x1024-duration-picker.png`、`1280x800-duration-picker.png`、`375x812-duration-picker.png`，以及各自 `-after-10min.png`。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：768×1024 时长卡左右边缘不再被左右栏遮切，全部文案与按钮完整可见可点；原问题未再出现。
2. **体验**：点 10 min 直接进入坐中，选后 overlay 自动回到 z10。
3. **UI 排版**：卡片位置尺寸不变，居中，避开 48px 顶栏与底部旅程条；1280 与 375 无回归。375 坐中 `Rise` 被底部旅程条遮盖为既有问题（已记入合入后清单），非本刀范围。
4. **结论**：就本刀目标而言**可接受**。模拟测试 ≠ 人工已验。
