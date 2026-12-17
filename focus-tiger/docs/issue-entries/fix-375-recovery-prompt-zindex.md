---
ledger: 375 窄屏练习结束后「Want a way back if this device forgets?」提示卡被 Calm / TODAY 卡片挡住
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-recovery-prompt-zindex · 坐完提示卡在 375 被左栏 Calm / TODAY 压住、在 1280 被顶栏盖住标题

基线 `origin/develop` = `8e921635`（派单时写的 `5835bb6b` 之后只多了 docs 提交 `7ef69546`、`8e921635`）。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未合。状态 `跟进中`，不标已验，待 Armstrong 人工确认。

## 现象

`/?product=1` 在 375×812 完成一次练习、退出 Reflection 回到首页后，顶部出现的坐完一次轻提示 `#email-journey-sit-complete-prompt`（「Want a way back if this device forgets?」，按钮 `Save or restore with email` / `Not now`）被 `Calm 00:00` 和 `TODAY 1 min` 卡片盖住，只露出最上面一行字，两个按钮都点不到（复测图 `/workspace/retest-wide-reflection-card-max-height/375x812-02-home-after-reflection-exit.png`）。

## 根因

- 提示卡挂在 `#ui-overlay` 里，自身 `z-index: 17`（`Z.OVERLAY_DIM`），但 `#ui-overlay` 本身是 `position: fixed; z-index: 10`，形成层叠上下文，子节点的 17 只在这一层内部比较。
- 手机档 v2 左栏 `#ft-home-v2-left` 挂在 `body` 上，`position: fixed; z-index: 12`（`Z.CLUSTER`），里面是 `#ft-home-v2-skeleton-left-calm` 与 `#ft-home-v2-skeleton-left-today`，在窄屏上横排堆在舞台顶部，正好压在提示卡的位置。
- 所以整层 `#ui-overlay`（10）低于左栏（12），提示卡被盖住。修复前实测：提示卡 z=17，`#ui-overlay` z=10，左栏 z=12；提示文案与两个按钮中心及卡片内 7×5 网格取样点的 `elementFromPoint` 大多命中 Calm / TODAY 卡片；真实鼠标点 `Not now` 无效，提示卡不关闭，localStorage 也没有写入 dismissed。

## 修复

- 只改提示卡自己的文件 `src/ui/EmailJourneySitCompletePromptUI.js`，在它注入的样式里加一条只作用于手机档的规则：
  `body.ft-home-layout-v2.ft-home-v2-phone:has(#email-journey-sit-complete-prompt) #ui-overlay { z-index: 15; }`（`Z.PANEL`）。
- 提示卡在 DOM 中时把 `#ui-overlay` 抬到 15：高于左栏 12，低于 body 级 dock 16、窄屏壳 `Z.NARROW_SHELL` 30 和手机顶栏 `Z.NARROW_STAGE` 32。提示卡离开 DOM 后 `:has()` 不再匹配，`#ui-overlay` 自动回到 10。与 flower-blow 欢迎气泡、Messages 面板、窄屏 Reflection 的做法一致。
- 没有改 `homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`TigerReflectionMoment.js`、`homeLayoutV2TopBar.js`；1280 宽屏和 tablet 不受影响；没有新增 z 数字层。

## 改动文件

- `focus-tiger/src/ui/EmailJourneySitCompletePromptUI.js`
- `focus-tiger/src/ui/EmailJourneySitCompletePromptUI.test.js`（新增 1 条回归用例）
- `focus-tiger/docs/issue-entries/fix-375-recovery-prompt-zindex.md`（本文件）

## 本地门禁

- `node --test src/ui/EmailJourneySitCompletePromptUI.test.js src/core/practiceBackup/emailJourneySitCompletePrompt.test.js src/ui/FlowerBlowWelcomeBubbleUI.test.js`：6 项全部通过。回归用例断言手机档 `:has()` 规则存在、`PANEL` 大于 `CLUSTER`、小于 `DOCK` / `NARROW_SHELL` / `NARROW_STAGE`，且宽屏 / tablet 没有对应规则。
- `npm run check:z-index`：OK。
- `npm run check:z-index-literals`：OK。
- `npm run audit:entry-signal-lint`：OK。
- `npm run docs:check`：OK。
- `npm run build`：通过。
- 没有跑全量单测，也没有跑全量 E2E。

## 模拟鼠标点击验证（`http://127.0.0.1:5186/?product=1`，Playwright Chromium）

指定端口 5185 当时被另一条线的 `wt-panel-hover-help-touch-visible` 预览占用，没有动它，改用空闲的 5186；测完已停掉 5186。

触发方式：真实流程 Begin Practice → 1 min → 等练习结束 → Reflection 里 Skip all → Continue 回到首页。首次练习后若出现 Practice Study 研究邀请卡，会挡住这条提示（代码里 `otherPostSitInviteVisible` 会让提示让路），所以测试前预置 `focus-tiger.co-practice-research-first-sit-prompt.v1` 为已结束，让提示卡稳定出现。

截图目录：`/workspace/verify-375-recovery-prompt-zindex/`

- `00-before-narrow-from-retest.png`：派单附带的复测图（修复前）。
- `00-before-narrow-prompt-open.png`：本分支基线、修复前 375，提示卡被 Calm / TODAY 盖住。
- `00-before-narrow-prompt-after-click.png`：修复前 375 点 `Not now` 后，提示卡仍在。
- `01-narrow-recovery-prompt-open.png`：修复后 375，提示卡完整显示在 Calm / TODAY 之上。
- `02-narrow-recovery-prompt-after-click.png`：修复后 375 点 `Not now`，提示卡关闭。
- `03-wide-recovery-prompt-open.png`：1280 提示卡出现，按钮可见，但提示文案被顶栏盖住。
- `04-wide-recovery-prompt-after-click.png`：1280 点 `Not now`，提示卡关闭。

实测数据：

- 375 修复后：`#ui-overlay` computed z 从 10 变为 15，左栏仍为 12，窄屏壳 30。提示文案左 / 中 / 右、`Save or restore with email` 与 `Not now` 各自中心和左右端、卡片顶边与底边，以及卡片内 7×5 网格共 44 个取样点，`elementFromPoint` 全部命中提示卡内部，0 个被盖。真实鼠标点 `Not now` 后提示卡从 DOM 移除，localStorage 写入 `{"dismissed":true}`，`#ui-overlay` 回到 10。
- 1280：`#ui-overlay` 仍为 10（规则不作用于宽屏）。取样点全部命中提示卡，点 `Not now` 能关闭并写入 dismissed。但提示卡 `top` 为 12px，宽屏 v2 顶栏（body，z 14）高约 48px 且盖在 `#ui-overlay`（z 10）之上，所以「Want a way back if this device forgets?」这行文案被顶栏盖住，只露出下面两个按钮。`elementFromPoint` 在文案处仍命中提示卡，说明顶栏中段不拦截点击，但视觉上文字被遮住。
- 两档均无实验室调试面板；console error 0，pageerror 0。

### 4 个维度的结论

1. **Bug**：375 的压盖已修好，提示卡全文和两个按钮完整显示在 Calm / TODAY 之上，`Not now` 一次点中并关闭，关闭后 `#ui-overlay` 层级恢复。1280 没有因本刀产生回归，但有一处既有问题：宽屏提示卡的文案被顶栏盖住，只露出两个按钮（`03-wide-recovery-prompt-open.png`）。原因是提示卡在宽屏用 `homeClearanceTopCss()` 约 12px 的 top，落在约 48px 高的顶栏下面，而顶栏 z 14 高于 `#ui-overlay` z 10。这不在本刀 375 范围，本刀没有修；建议另开一刀，参照 flower-blow 欢迎气泡把宽屏 v2 下的提示卡 top 推到顶栏下方。
2. **体验**：375 提示内容完整可读，按钮好点，关闭干净。1280 用户看不到提示文案，只看到两个按钮，不知道这两个按钮在问什么，体验不好。
3. **宽窄屏 UI 排版**：375 提示卡居中、圆角、间距正常，没有裁切或错位，盖在 Calm / TODAY 上方层次清楚。1280 排版位置与修复前一致，但文案被顶栏遮住属于明显的遮挡问题。
4. **总体**：375 这一项可以接受。1280 的文案遮挡建议另开一刀处理，或由 Armstrong 判断是否纳入。模拟测试不等于账本人工验收，待 Armstrong 人工确认。

## 追加：1280 宽屏 v2 提示卡标题被顶栏盖住（同一分支第二个提交）

### 现象

上一提交修好 375 后，在 1280×800 看到提示卡 `top` 约 12px，落在约 48px 高的宽屏 v2 顶栏下面；顶栏在 body 上 z 14，高于 `#ui-overlay` z 10，所以「Want a way back if this device forgets?」这行标题被顶栏盖住，只露出下面两个按钮（`03-wide-recovery-prompt-open.png`）。

### 修复

- 仍只改 `src/ui/EmailJourneySitCompletePromptUI.js`，参照 flower-blow 欢迎气泡的顶栏避让偏移，给 desktop / tablet 档加：
  `body.ft-home-layout-v2.ft-home-v2-desktop #email-journey-sit-complete-prompt, body.ft-home-layout-v2.ft-home-v2-tablet #email-journey-sit-complete-prompt { top: max(max(12px, calc(env(safe-area-inset-top, 0px) + 10px)), calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px))) !important; }`
- `!important` 用来盖过 `tryShow()` 写的 inline `top`。手机档不加这条，375 保持原有窄屏 clearance。
- 没有改四个 Wave 1/2 热点文件，也没有改 z-index。

### 门禁

- `node --test src/ui/EmailJourneySitCompletePromptUI.test.js src/core/practiceBackup/emailJourneySitCompletePrompt.test.js src/ui/FlowerBlowWelcomeBubbleUI.test.js`：7 项全部通过（新增 1280 回归用例：desktop / tablet 选择器存在、使用顶栏高度 48px + 间距 8px、带 `!important`、手机档没有改 top 的规则）。
- `check:z-index`、`check:z-index-literals`、`audit:entry-signal-lint`、`docs:check`：OK。
- `npm run build`：通过。测完已删 `focus-tiger/dist`。

### 模拟鼠标点击复核（`http://127.0.0.1:5187/?product=1`，端口已停）

- `05-wide-recovery-prompt-after-fix.png`：1280 提示卡整体在顶栏下方，标题和两个按钮完整可见，卡片底边在小老虎耳朵上方，没有挡住小老虎。提示卡 rect 顶部 y=64。标题左 / 中 / 右、两个按钮中心与左右端、卡片顶边与底边及 7×5 网格取样点 `elementFromPoint` 全部命中提示卡，0 个被盖。
- `06-wide-recovery-prompt-after-click-fix.png`：1280 真实鼠标点 `Not now`，提示卡关闭，localStorage 写入 `{"dismissed":true}`。
- `07-narrow-recovery-prompt-recheck.png`：375 复核，提示卡 rect 仍为顶部 y=66，`#ui-overlay` 为 15，取样点 0 个被盖，全文和按钮完整显示在 Calm / TODAY 之上。
- `08-narrow-recovery-prompt-recheck-after-click.png`：375 点 `Not now` 后提示卡关闭，写入 dismissed，`#ui-overlay` 回到 10。
- 说明：本轮第一次 1280 截图（02:09）里提示卡没有画出来，但 DOM 显示它已挂载、样式正常，点击 `Not now` 也能关闭；之后重跑并在截图前多等 0.5 秒，提示卡正常画出（即 `05`）。判断是截图时机问题，不是样式问题。
- 两档均无实验室调试面板；console error 0，pageerror 0。

### 更新后的 4 个维度结论

1. **Bug**：375 被 Calm / TODAY 压住的问题已修好；1280 标题被顶栏盖住的问题也已修好。两端提示卡的标题和两个按钮都完整可见，`Not now` 都能一次点中并关闭。
2. **体验**：两端都能读到完整提示并直接选择，关闭干净。
3. **宽窄屏 UI 排版**：375 居中、圆角正常，没有裁切错位；1280 提示卡位于顶栏下方、小老虎头顶上方，居中，没有压住小老虎或两侧卡片。375 关闭后 Calm 与 TODAY 之间仍露出一点「Try touching or tapping…」提示，这是原有的 Idle 提示，与本刀无关。
4. **总体**：375 与 1280 两端目前效果都可以接受。模拟测试不等于账本人工验收，待 Armstrong 人工确认。
