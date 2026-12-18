---
ledger: Unlock Sanctuary 卡片被自己的 blur 背板压在下面，三端文字模糊不可读
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/sanctuary-card-above-own-backdrop（Wave 10-C）

状态：**跟进中**（模拟鼠标点击测试 ≠ 人工已验；未标已验）。分支基于 `origin/develop` `87faf838`。未 push、未开 PR。

## 现象
- 在 `/?product=1` 打开「Unlock Yin's Sanctuary」卡片（`#yin-sanctuary-card`）后，`375×812`、`768×1024`、`1280×800` 三端卡片内容都呈模糊状态，标题、说明、按钮文字无法阅读；背景的模糊是预期的背板效果，但卡片本身也被模糊了。
- 通过 Support Yin 弹窗的「Unlock Sanctuary」按钮进入，以及通过 `window.__sanctuaryUnlock.open()` 打开，结果一致。
- 卡片内按钮仍可命中（背板 `pointer-events: none`），所以问题是「看得见但看不清」，属于可见性 / 可读性缺陷。
- 修复前证据：`/workspace/retest-wave10c/375x812-before-sanctuary-api.png`、`768x1024-before-sanctuary-api.png`、`1280x800-before-sanctuary-api.png`、`375x812-pre3-sanctuary.png`。

## 根因
- `#yin-sanctuary-card` 样式表写 `z-index: Z.SANCTUARY_CARD`（27），但玻璃卡片 deck（`glassCardDeck.js`）会写入内联 `z-index: 18/19`（GLASS_CARD / GLASS_CARD_FRONT），覆盖样式表。
- 卡片自己的背板 `#yin-sanctuary-backdrop` 创建时指定 `zIndex: Z.SUPPORT_MODAL`（26），并带 `blur(8px)`。18/19 < 26，背板画在卡片之上，把卡片一起模糊。
- 对照：`MembershipUnlockUI.js` 的背板是 `Z.OVERLAY_DIM`（17），卡片内联 18/19 在其上方，所以 Membership 卡片清晰，不受影响，本刀未改它。
- 375 下打开 Sanctuary 时窄屏壳为 `is-suppressed`，首页 `Begin Practice` 等按钮已隐藏，因此本问题不是窄屏壳（30）压盖。

## 改动（仅 Sanctuary 自身文件）
- `focus-tiger/src/ui/SanctuaryUnlockUI.js`：新增规则 `#yin-sanctuary-card.yin-sanctuary { z-index: ${Z.SANCTUARY_CARD} !important; }`。
  - 使用既有令牌 `Z.SANCTUARY_CARD`（27），高于自身背板 26，低于 TOAST 40；无裸数字。
  - `!important` 仅用于压过 deck 写入的内联 z-index（与 Wave 9-H 邮箱登录面板同类写法）。
  - 原基础规则保留不变。
- 新增 `focus-tiger/src/ui/sanctuaryCardAboveOwnBackdrop.test.js`（2 条回归）。
- 未碰 `glassCardDeck.js`、`overlayBackdrop.js`、`MembershipUnlockUI.js`、`main.js`、`zIndexLayers.js`、`ISSUE_LEDGER.md` 及其他在途文件。

## 闸门
- 相关单测 node --test（新增 sanctuaryCardAboveOwnBackdrop.test.js 2 条 + PaidPanelsBackdropDim.test.js、textEntryOverlayDismiss.test.js、practiceMarksHomeV2Records.test.js、core/checkoutErrorOverlayPolicy.test.js）：25/25 通过。
- npm run check:z-index OK；check:z-index-literals OK；check:z-index-tokens OK。
- npm run audit:entry-signal-lint OK；npm run docs:check OK；npm run build 通过（随后已删 dist/）。

## 模拟鼠标点击实测（`/?product=1`，端口 5202，逐端单独运行）
截图目录 `/workspace/retest-wave10c/`：
- 修复前：`375x812-before-sanctuary-api.png`、`768x1024-before-sanctuary-api.png`、`1280x800-before-sanctuary-api.png`
- 修复后（API 打开）：`375x812-after-sanctuary-api.png`、`768x1024-after-sanctuary-api.png`、`1280x800-after-sanctuary-api.png`
- 修复后（Support Yin → Unlock Sanctuary 真实入口）：`375x812-after-sanctuary-via-support-cta.png`、`768x1024-after-sanctuary-via-support-cta.png`、`1280x800-after-sanctuary-via-support-cta.png`

| 视口 | 卡片 rect | 修复前计算 z | 修复后计算 z | 背板 z | 卡片内按钮命中 | 横向溢出 |
|---|---|---|---|---|---|---|
| 375×812 | 20,168,355,716 | 18 | 27 | 26 | 全部自身 | 无 |
| 768×1024 | 184,400,584,928 | 18 | 27 | 26 | 全部自身 | 无 |
| 1280×800 | 440,176,840,704 | 18 | 27 | 26 | 全部自身 | 无 |

无 pageerror。

## 四维结论
- **Bug**：三端 Sanctuary 卡片被自己的模糊背板盖住、文字不可读的问题已修复；修复后卡片计算 z 为 27，高于背板 26，卡片文字清晰。
- **体验**：三端 Not now / Unlock Lifetime / Send code / Verify & restore 均可命中；从 Support Yin 的 Unlock Sanctuary 入口进入也正常显示。
- **UI 排版**：三端卡片完整居中，无横向截断，上沿低于顶栏；背景保持模糊背板效果。
- **可接受度**：就本刀修复范围而言可接受；模拟测试 ≠ 人工已验，待人工验收。
