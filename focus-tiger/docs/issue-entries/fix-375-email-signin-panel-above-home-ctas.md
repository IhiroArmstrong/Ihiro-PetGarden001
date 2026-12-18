---
ledger: 375 窄屏「Sign in with email」面板下半部被首页 Begin Practice 与底部快捷图标压盖
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-email-signin-panel-above-home-ctas（Wave 9 - H）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838`。未 push、未开 PR。

## 现象
- `375×812` 从窄屏抽屉 Sit options 点「Sign in」打开 `#email-journey-restore-panel` 时，首页 `Begin Practice` 按钮压在面板下半部的说明文字上（「Sending a code means you agree…」），`Close` 按钮右侧也被按钮边缘压住；面板呈半透明，底下按钮清晰可见。
- `document.elementsFromPoint(187, 620)` 首个命中为 `ft-narrow-home-begin-practice`，其下才是面板。
- 修复前证据：`/workspace/retest-wave9h/375x812-pre-account.png`、`/workspace/retest-wave9h/375x812-probe-account.png`。

## 根因
- 面板是 `body` 直属子节点，样式表写 `z-index: Z.DOCK`（16），但玻璃卡片 deck（`glassCardDeck.js`）会写入内联 `z-index: 19`（GLASS_CARD_FRONT），覆盖样式表。
- `#ft-narrow-idle-shell` 是 `position: fixed; z-index: 30`（NARROW_SHELL）的层叠上下文，内部承载 `Begin Practice` 与底部首页图标；其子层虽为 16，但整体按 30 与 body 直属的 19 比较，因此首页按钮画在面板之上。
- 768 / 1280 下没有窄屏壳压盖，面板控件可正常命中。

## 改动（仅本面板自身文件）
- `focus-tiger/src/ui/EmailJourneyRestorePanelUI.js`：新增规则 `body > .email-journey-restore-panel:not([data-pref-sheet-embed='1']) { z-index: ${Z.REMINDER_PANEL} !important; }`。
  - 使用既有令牌 `Z.REMINDER_PANEL`（35），高于窄屏壳 30 与 staged 首页 chrome 32，低于 TOAST 40；无裸数字。
  - `!important` 仅用于压过 deck 写入的内联 z-index（仓库既有同类写法见 NarrowIdleShell 等）。
  - `body >` 与 `:not([data-pref-sheet-embed='1'])` 保证被 Preferences sheet 收纳的面板不受影响。
  - 原基础规则 `z-index: ${Z.DOCK}` 保留不变。
- 新增 `focus-tiger/src/ui/emailJourneyRestorePanelNarrowLayering.test.js`（3 条回归）。
- 未碰 `glassCardDeck.js`、`NarrowIdleShell.js`、`main.js`、`zIndexLayers.js`、`ISSUE_LEDGER.md` 及其他在途文件。

## 闸门
- `node --test` 相关单测（新增 3 条 + `EmailJourneyRestorePanelUI.test.js`）：11/11 通过。
- `npm run check:z-index` OK；`check:z-index-literals` OK；`check:z-index-tokens` OK。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过（随后已删 `dist/`）。

## 模拟鼠标点击实测（`/?product=1`，端口 5202，逐端单独运行）
截图目录 `/workspace/retest-wave9h/`：
- 修复前：`375x812-pre-account.png`
- 修复后：`375x812-post-account.png`、`375x812-post-account-after-type.png`、`375x812-post-account-after-close.png`
- `768x1024-post-account.png`、`768x1024-post-account-after-type.png`、`768x1024-post-account-after-close.png`
- `1280x800-post-account.png`、`1280x800-post-account-after-type.png`、`1280x800-post-account-after-close.png`

| 视口 | 面板 rect | 计算 z（内联） | 顶栏底 | 面板内被外部元素命中的采样点 | Email / Continue / Close 命中 | 横向溢出 |
|---|---|---|---|---|---|---|
| 375×812 | 16,258,359,666 | 35（19） | 48 | 0 | 自身 / 自身 / 自身 | 无 |
| 768×1024 | 144,486,624,840 | 35（19） | 48 | 0 | 自身 / 自身 / 自身 | 无 |
| 1280×800 | 400,302,880,656 | 35（19） | 48 | 0 | 自身 / 自身 / 自身 | 无 |

三端点击邮箱输入框后键入 `test@example.com` 均正确写入；点击面板内部不误关；点击 `Close` 后面板关闭。无 pageerror。

## 四维结论
- **Bug**：375 面板下半部被 `Begin Practice` 压盖的问题已修复，面板内采样点全部命中面板自身；768 / 1280 无回归。
- **体验**：三端可直接点输入框输入、点 Close 关闭，无误关或卡死。
- **UI 排版**：三端面板完整、无横向截断，上沿均低于 48px 顶栏。面板为半透明玻璃：375 下 Close 右侧仍隐约透出背后 `Begin Practice` 的轮廓，1280 下底部也隐约透出 `Begin Practice` 字样，属玻璃质感，不影响阅读与点击。768 / 1280 打开瞬间右上角「?」帮助按钮尚未淡入（稍后出现），为既有表现。
- **可接受度**：就本刀修复范围而言可接受；模拟测试 ≠ 人工已验，待人工验收。
