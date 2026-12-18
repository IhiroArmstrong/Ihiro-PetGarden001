---
ledger: fix-375-signin-panel-above-home-ctas
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-signin-panel-above-home-ctas · 375 窄屏 Sign in 面板被首页 CTA 压住

基线 `origin/develop` = `b353c3a0`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未合。状态 `跟进中`，不标已验，待 Armstrong 人工确认。

## 现象

`/?product=1` 在 375×812 下点顶栏 `Sign in` 打开 `#email-journey-restore-panel` 后，首页的 `Whenever you are ready.`、金色 `Begin Practice` 和底部三个圆形练习按钮浮在面板上方，压住面板底部的免责声明和 `Close` 一带（PR #2137 核图 `/workspace/verify-pr2137/05-narrow-signin-help.png`）。

## 根因

- `#email-journey-restore-panel` 挂在 `document.body` 下，打开后玻璃叠层给它 inline `z-index: 19`（`Z.GLASS_CARD_FRONT`）。
- 窄屏首页 CTA（`#ft-narrow-home-idle-greeting`、`#ft-narrow-home-begin-practice`、`#ft-narrow-home-ctas` 三圆按钮）是 `#ft-narrow-home-ctas` 的子节点，而它在 `.ft-narrow-idle-shell` 里；壳是 `position: fixed; z-index: 30`（`Z.NARROW_SHELL`），形成独立层叠上下文。
- 所以面板自身 z 19 低于整个窄屏壳的 30，CTA 画在面板上面。修复前实测：面板 z=19，壳 z=30，`Begin Practice` 与三圆按钮中心的 `elementFromPoint` 命中的是按钮本身。
- 对照 `#custom-rituals-library-panel`（My Practices）：它打开时窄屏首页 CTA 不显示，所以看不到这种压盖。

## 修复

- `src/ui/homeLayoutV2ResponsiveZIndexFix.js`：新增一条只作用于手机档的规则
  `body.ft-home-layout-v2.ft-home-v2-phone #email-journey-restore-panel:not([hidden]) { z-index: 31 !important; }`
  （`Z.NARROW_SHELL + 1`，高于窄屏壳 30，低于手机顶栏 `Z.NARROW_STAGE` 32；`!important` 用来盖过叠层写的 inline z）。
- 面板关闭后带 `hidden`，规则不再生效，首页 CTA 回到原样。
- 1280 宽屏（`ft-home-v2-desktop`）不受影响；没有改悬停 `?` 样式，也没有改 Reflection。

## 改动文件

- `focus-tiger/src/ui/homeLayoutV2ResponsiveZIndexFix.js`
- `focus-tiger/src/ui/homeLayoutV2ResponsiveZIndexFix.test.js`（新增 1 条回归用例）
- `focus-tiger/docs/issue-entries/fix-375-signin-panel-above-home-ctas.md`（本文件）

## 本地门禁

- `node --test src/ui/homeLayoutV2ResponsiveZIndexFix.test.js src/ui/EmailJourneyRestorePanelUI.test.js`：12 项全部通过（回归用例断言手机档打开态面板 z 大于 `NARROW_SHELL`、小于 `NARROW_STAGE`，且宽屏没有对应规则）。
- `npm run audit:entry-signal-lint`：OK。
- `npm run docs:check`：OK。
- `npm run check:z-index` / `check:z-index-literals`：OK。
- `npm run build`：通过。
- 没有跑全量单测，也没有跑全量 E2E。

## 模拟鼠标点击验证（`http://127.0.0.1:5184/?product=1`，Playwright Chromium）

截图目录：`/workspace/verify-375-signin-zindex/`

- `00-before-narrow-signin-open.png`：修复前 375 打开 Sign in，`Begin Practice` 和三圆按钮压在面板上。
- `00-narrow-home-before-open.png`：修复后 375 首页。
- `01-narrow-signin-open-after.png`：修复后 375 打开 Sign in（顶部有横屏建议气泡）。
- `01b-narrow-signin-open-no-landscape-tip.png`：关掉横屏建议气泡后的同一状态。
- `02-narrow-signin-closed-home-restored.png`：375 点 `Close` 后面板关闭，首页 CTA 恢复。
- `02b-narrow-after-begin-practice-click.png`：关闭后再点 `Begin Practice`，出现时长选择「How long shall we sit with the breath?」。
- `03-wide-signin-open-after.png`：1280 打开 Sign in。
- `04-wide-signin-closed-after.png`：1280 点 `Close` 后回到首页。

实测数据：

- 375 打开时面板 computed `z-index` = 31，窄屏壳 = 30。免责声明三处取样点、`Close` 中心、面板底边中点的 `elementFromPoint` 都命中面板内部。`Begin Practice`、三圆按钮与面板重叠区域的 36 个取样点全部命中面板，没有一个命中首页按钮。
- 375 点 `Close` 后面板 `hidden`，`Begin Practice` 和三圆按钮可见且中心可命中；实际点击 `Begin Practice` 进入时长选择。
- 1280 打开时面板 z 仍为 19（规则不作用于宽屏），`Close` 可点，关闭后首页恢复。
- 两档均无实验室调试面板；console error 0，pageerror 0。

### 4 个维度的结论

1. **Bug**：375 的压盖已修好。Sign in 面板打开时完整盖在 `Whenever you are ready.`、`Begin Practice` 和三圆按钮之上，免责声明和 `Close` 不再被压住，`Close` 可点；关闭后首页按钮恢复可点。1280 没有因本刀产生回归。但 1280 本身有同类既有问题：宽屏 `Begin Practice` 的上半截和文字露在 Sign in 面板底部上方，`elementFromPoint` 在按钮中心命中的是按钮本身（`03-wide-signin-open-after.png`，与 PR #2137 核图 `01a-wide-signin-open.png` 相同）。这是宽屏既有问题，不在本刀范围，本刀没有修。
2. **体验**：375 面板内容完整可读，`Close` 一次点中。面板是半透明玻璃，底下 `Begin Practice` 的金色会隐约透出来，但不影响阅读和点击。
3. **宽窄屏 UI 排版**：375 面板位置、圆角、标题栏 `?` 都正常，没有裁切或错位；三圆按钮只有顶部一小条被面板盖住，其余露在面板下方，属于正常遮挡。1280 排版与修复前一致，但有上面说的 `Begin Practice` 露出。
4. **总体**：375 这一项可以接受。1280 的同类露出建议另开一刀处理，或由 Armstrong 判断是否纳入。模拟测试不等于账本人工验收，待 Armstrong 人工确认。
