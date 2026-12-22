---
ledger: 2026-12-22 首包 macOS 桌面端键盘体验：弹窗 Esc 关闭一致性（P2）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-modal-escape-consistency · 4 个弹窗接入 overlayEscapeStack

静态巡检发现 4 个用户可直接打开的面板没有接 Esc 关闭，或 Esc 行为和面板内「返回」不一致。本支把它们统一接到 \`overlayEscapeStack\`（只关最上层），打开时成对推入、关闭 / 销毁时释放，不留残留层。不改 \`ISSUE_LEDGER.md\` 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop \`98d1a9b76\`。

## 改动

| 面板 | 文件 | 改动 |
|---|---|---|
| Practice Study 同意卡 | \`src/ui/PracticeStudyConsentPanelUI.js\` | 原来没有 Esc。\`openPanel()\` 推入层（id \`practice-study-consent-panel\`，Esc → \`closePanel()\`）；\`closePanel()\`、\`destroy()\` 释放。 |
| Focus 时长选择 | \`src/ui/FocusDurationPickerUI.js\` | 原来没有 Esc。进入 \`pick\` 时推入层（id \`focus-duration-picker\`，Esc → \`leave()\`，与点 Leave 一样安静离开、不开表）；\`leave()\`、\`hide()\`、\`selectDuration()\`、\`selectOpenEnded()\`、\`dispose()\` 释放。 |
| 共修礼品画卡 | \`src/ui/CoPracticeGiftArtCardUI.js\` | 原来只能点关闭按钮或遮罩。\`open()\` 成功后推入层（id \`co-practice-gift-art-card\`，Esc → \`close()\`）；\`close()\` 释放。找不到画作、没有打开时不推入。 |
| Membership 解锁卡 | \`src/ui/MembershipUnlockUI.js\` | 原来自己在 document 上绑了 \`_onKeyDown\`，Esc 一律直接关闭，在 restore（填邮箱 / 验证码）视图会丢掉已填内容。改为 \`open()\` 推入层（id \`yin-membership-card\`），去掉原来的原始 Esc 监听和 \`destroy()\` 里对应的移除。Esc 时若 \`_view === 'restore'\`，走与 \`restoreBackBtn\` 相同的逻辑回到 subscribe / active（抽成 \`_leaveRestoreView()\`），面板保持打开、层保留；再按一次 Esc 才 \`close()\`。\`close()\`、\`destroy()\` 释放。 |

四处推入前都先释放自己上一次的句柄，重复打开不会叠层。Membership 原来的原始监听在冒泡阶段，不在栈里，打开在它上面的其他面板按 Esc 时可能连带关掉 Membership；接入栈后只关最上层。

## 测试

新增 \`src/ui/modalEscapeConsistency.test.js\`（轻量假 DOM，直接调 \`dispatchOverlayEscape\`）：

- 4 个面板打开后都出现在 \`peekOverlayEscapeStackIds()\`，重复打开不叠层；关闭 / 离开 / 选择 / 销毁后栈回到空。
- Practice Study、礼品画卡：Esc 关闭。
- 时长选择：pick 阶段 Esc 调 \`leave()\`（触发 \`onLeave\`）；\`leave\` / \`hide\` / \`selectDuration\` / \`selectOpenEnded\` / \`dispose\` 都释放。
- Membership：restore 视图第一次 Esc 回到 subscribe 且不关闭，第二次 Esc 关闭；subscribe 视图 Esc 直接关闭；\`close()\` / \`destroy()\` 释放；源码不再有 \`_onKeyDown\`。

定向单测 98/98 通过（新测试 5 条 + \`overlayEscapeStack\`、Membership、Practice Study、时长选择相关、Esc / 文字输入遮罩、生命周期边界等相关测试）。\`npm run check:bundle-prepush\` 见回报。没有跑全量测试、E2E 或浏览器。

## 未做 / 待确认

- 没有做人工手测或浏览器模拟点击，Esc 实际手感待人工确认。
- Membership restore 视图回到 active（已解锁用户）的分支与 Back 按钮共用同一段逻辑，单测只覆盖了新用户的 subscribe 分支。
