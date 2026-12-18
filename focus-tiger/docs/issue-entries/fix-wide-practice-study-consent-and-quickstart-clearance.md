---
ledger: 宽屏 1280×800 Practice Study 同意面板顶部压进 48px 顶栏；Quick start 左缘被左栏覆盖（W3 未修）
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-practice-study-consent-and-quickstart-clearance

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `87faf838`。未 push、未开 PR。未改任何禁碰文件与 `ISSUE_LEDGER.md`。

## W2 根因

- `src/ui/PracticeStudyConsentPanelUI.js` 中 `.practice-study-consent-panel` 为 `position: fixed`，靠 `bottom: 18%` 定位，内容较高时面板向上生长。
- 1280×800 下丙的巡检截图 `/workspace/verify-wave6d-tablet-wide-audit/1280-more-32-practice-study.png` 显示面板顶部约 y=29，压进 48px 顶栏 `#ft-home-v2-topbar`。

## W2 改动

- `src/ui/PracticeStudyConsentPanelUI.js`：新增 `box-sizing: border-box`；在 `@media (min-width: 480px)` 下，对 `body.ft-home-layout-v2` 的 `.practice-study-consent-panel` 设置：
  - `top: max(calc(var(--ft-v2-top, calc(var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px))) + 8px), calc(env(safe-area-inset-top, 0px) + 56px))`
  - `bottom: auto`
  - `max-height: calc(100dvh - var(--ft-v2-top, …) - 24px - env(safe-area-inset-bottom, 0px))`，面板内部保持 `overflow: auto`。
- 初版曾把同一规则也套到手机档（含 `ft-narrow-stage-practice-study`）。375×812 实测发现 `bottom: auto` 后面板向下长到 y=786，`Begin Practice` 与三球压在面板内容上，因此改为只在 ≥480px 生效，手机档保持原 `bottom` 锚点。
- `src/ui/practiceStudyConsentPanel.test.js`：新增回归用例，校验顶栏避让规则、`bottom: auto`、`max-height` 约束、`@media (min-width: 480px)` 限定，以及手机档选择器未被加入该规则。

## W3（未修）

- 在基线 `87faf838` 的整个 git 树中 `git grep "quick-start-overlay"` **无任何命中**，`#quick-start-overlay` 不存在。
- 参考截图 `1280-more-01-quick-start.png` 在 `/workspace/verify-wave6d-tablet-wide-audit/` 中不存在；同序号文件为 `1280-more-01-how-shall-we-sit.png`（More 菜单第 1 项 “How Shall We Sit?”）。
- 产品里的 Quick Start 现为首页 “Breath practice” 球：`#quick-start-focus` 定义于 `focus-tiger/src/ui/CompanionModePicker.js` L134（样式 L563）；宽屏首页球 `#ft-wide-home-quickstart` 在 `WideIdleMoreMenu.js` L591；窄屏宿主在 `NarrowIdleShell.js`。`WideIdleMoreMenu.js`、`NarrowIdleShell.js` 在禁碰名单内。
- 因无法确认 W3 所指覆盖层及其归属文件，本刀**未修 W3**，留待 Grokie 确认具体对象后再派。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/practiceStudyConsentPanel.test.js` | 3/3 通过 |
| `npm run check:z-index` / `check:z-index-literals` / `check:z-index-tokens` | 全部 OK |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（小写 `/?product=1`，Playwright Chromium）

截图目录：`/workspace/verify-wide-practice-study-quickstart/`

| 截图 | 结果 |
|---|---|
| `1280-practice-study-open.png` | 从 `#ft-wide-more-btn` → Preferences → Practice Study 真实点击打开。面板 rect top=67（≥52），完整位于 48px 顶栏之下；bottom=694，底部不裁切；scrollHeight=clientHeight=625，内容完整；Close 可见。console error / pageerror：0。 |
| `1280-practice-study-closed.png` | 点 Close 后面板 `hidden=true`。截图中出现首次访问的 “A quieter desk” 引导卡（带 Skip），属引导浮层，面板本身已关闭。 |
| `375-practice-study-open.png`（08:34，限定 ≥480px 之后） | 手机档保持原底部锚点：css top≈0、bottom≈146px。面板 rect top=8，伸进顶栏区域；`Begin Practice` 与三球（`#ft-narrow-home-sit`）压在面板下半部的勾选项与按钮上。 |
| `375-practice-study-closed.png` | 点 Close 后面板 `hidden=true`，回到首页。 |

## 4 维度结论

1. **Bug**：1280×800 的 W2 已修复，面板顶部 y=67，不再压进顶栏。375×812 上发现既有问题：面板顶部 y=8 伸进顶栏，且 `Begin Practice` 与三球覆盖面板下部内容（面板 z-index 19）。手机档样式与基线一致（本刀规则不作用于 <480px），判断为既有问题，非本刀引入；但它说明 375 的 Practice Study 面板体验不合格，建议另开一刀处理。W3 未修（见上）。
2. **体验**：1280 打开、阅读、关闭顺畅。375 下部勾选项被首页按钮遮挡，阅读与点击受干扰。
3. **UI 排版/样式**：1280 面板居中、边距正常，无截断或重叠。375 面板与顶栏、底部 CTA 有重叠。
4. **是否可接受**：就本刀 1280 顶栏避让目标而言**可以接受**；375 的既有重叠不可接受，需单独修复。模拟测试不等于账本人工验收已通过，未标已验。
