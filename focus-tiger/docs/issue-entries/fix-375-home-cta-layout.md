---
ledger: 375 窄屏首页 · Begin Practice 下方 3 个快捷圆按钮文字挤压重叠 + 「Whenever you are ready.」压在 Yin 坐垫上
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-home-cta-layout（FIX-12 · Wave 3 - B）

状态：**跟进中**（模拟测试 ≠ 人工已验，待 Armstrong 人工验收）。

## 现象
- 375×812 首页 `Begin Practice` 下方 3 个快捷圆按钮（`Breath practice` / `Sit with Yin` / `Five moments with Yin`）：按钮是固定 72/83px 方框、`inline-flex` 默认横排，图标 + 右侧文字标签放不下，标签被挤成窄条并溢出压到相邻圆圈上（修复前 `Sit with Yin` 标签宽仅 19px）。
- `Whenever you are ready.`（`#ft-narrow-home-idle-greeting`，fixed，bottom 240px，实测 y 553.9–572）落在 `#sprite-stage` 内 Yin 的棕色坐垫上（坐垫底部实测 ≈575px），中间文字被坐垫盖住。

## 根因
1. `NarrowIdleShell.js` 中 `.ft-narrow-home-ctas__btn.is-asset` 为 `inline-flex`（默认 row）且固定宽高；v2 标签 `.ft-home-cta-caption` 作为 flex 子项排在图标右侧。
2. 窄屏 `NarrowIdleShell.js` 把 `#sprite-stage` 设为 inset 0（`#sprite-overlay` 为 fixed 且 zoom 1.28），Yin + 坐垫画到底部 ≈575px，而标语固定在 554–572px。

## 改动
- `focus-tiger/src/ui/homeLayoutV2ResponsiveZIndexFix.js`：仅在文件末尾追加独立区块 `FIX-12`，整体包在 `@media (max-width: 479px)`（与仓库 phone band `<=479` 一致）且选择器均限定 `ft-home-v2-phone`：
  - `.ft-narrow-home-ctas__row` 改为 `grid-template-columns: repeat(3, minmax(0, 1fr))`；
  - 3 个按钮（排除 `[hidden]`）改为 `flex-direction: column`，宽 100%、最大 112px、高自适应；图标统一 56×56；标签在图标下方、宽 100%、居中、可换行；
  - `#sprite-stage` `transform: translateY(-22px)`（×1.28 ≈ 上移 28px），Yin + 坐垫整体上移，坐垫底部 ≈546px；
  - 标语 `left/right: 16px`、取消 `max-width: 18rem`，水平居中。
- 未改 `TigerReflectionMoment.js`、`homeLayoutV2TopBar.js`、`preferenceSheetEmbed.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`NarrowIdleShell.js`、`ISSUE_LEDGER.md`。
- 新增回归单测 `focus-tiger/src/ui/narrowHomeCtaLayout375.test.js`（4 条）。

## 闸门
- `node --test` 相关单测 35/35 通过（新测 + `homeLayoutV2ResponsiveZIndexFix.test.js` + `NarrowIdleShell.test.js` + `homeLayoutV2DesignFreezeSkeleton.test.js` + `homeLayoutV2.test.js`）。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 成功。

## 实测几何（375×812，`/?product=1`）
| 项目 | 修复前 | 修复后 |
|---|---|---|
| `#sprite-stage` bottom | 575.3 | 547.2（坐垫底像素 ≈546） |
| 标语 | x 12，w 288，y 553.9–572（压坐垫） | x 16，w 343，y 553.9–572（坐垫底 ≈546，间距 ≈8px） |
| 标语底 → Begin Practice 顶 | 572 → 586 | 572 → 586 |
| Breath practice 标签 | 36.9×22.8，在图标右侧 | 110.3×11.9，在图标下方单行 |
| Sit with Yin 标签 | 19.1×34.2（竖条） | 110.3×11.9，单行 |
| Five moments with Yin 标签 | 42.9×34.2，右侧 | 110.3×11.9，单行 |
| 三按钮两两重叠 | 标签溢出与邻圈重叠 | 0（按钮/图标/标签全部不重叠） |
| 图标中心 x = 按钮中心 x | 否（图标偏移） | 是（71.2 / 187.5 / 303.8） |

三按钮均在 0..375 视口内；行底 716，journey 顶 732。

## 截图
- 修复前：`/workspace/retest-375-home-cta-layout/before-375x812-home.png`
- 375 首页：`/workspace/retest-375-home-cta-layout/375x812-01-home-cta-layout.png`
- 点击 Breath practice：`/workspace/retest-375-home-cta-layout/375x812-02a-click-quickstart-early.png`、`375x812-02-click-quickstart.png`
- 点击 Sit with Yin：`/workspace/retest-375-home-cta-layout/375x812-03-click-sit.png`（另存 `375x812-02-quick-btn-click.png`）
- 点击 Five moments with Yin：`/workspace/retest-375-home-cta-layout/375x812-04-click-honesty.png`
- 1280 首页：`/workspace/retest-375-home-cta-layout/1280x800-01-home.png`

## 模拟鼠标点击测试结论（模拟测试 ≠ 人工已验）
1. **Bug**：修复前两处问题均复现；修复后 375 下 3 个快捷按钮图标在上、文字在下居中单行显示，无挤压、无重叠；`Whenever you are ready.` 完整显示在坐垫下方约 8px 处，不再被坐垫遮挡。点击 Sit with Yin 打开「What is present right now?」，点击 Five moments with Yin 打开「Share Your Quiet Moments」，点击 Breath practice 出现「Breath practice」提示气泡及「Try touching or tapping…」提示，按钮有响应。全程 0 console/page error，无 Lab 面板。
2. **体验**：三个入口等宽三列、点击目标更大更清晰；标语可读。仍有既有提示：窄屏「A wider view… turn your phone sideways」横屏建议气泡停在顶部卡片上；Five moments 面板内「It's late. I'm resting…」提示气泡压在选项文字上（本刀范围外，未改）。
3. **UI 排版**：375 三列整齐、标签不折行；标语位于舞台卡片下部浅色底上、坐垫下方，距 Begin Practice 约 14px。1280×800 宽屏首页无回归（宽屏规则不受 `<=479px` 区块影响，`Samatia` 完整、标语与 Begin Practice 正常）。375 顶栏 `Samat` 裁切为基线既有问题（另一刀），未动。
4. **结论**：**可接受**（就本刀两处窄屏排版目标而言），待人工验收。

## 备注
- 指定端口 5186 被另一 worktree（`wt-375-recovery-prompt-zindex`）的 `vite preview` 占用，未动它；本刀实测改用 5196，结束后已停止。
