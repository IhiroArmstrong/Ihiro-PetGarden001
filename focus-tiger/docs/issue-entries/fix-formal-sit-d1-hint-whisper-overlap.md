---
ledger: 'Testie T78 P2 · 正式静坐开头 D1 Rise 引导条与低语胶囊重叠'
kind: progress
status: 跟进中
updated: 2026-12-29
---

# fix/formal-sit-d1-hint-whisper-overlap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `26e2d94e81bbfccef546d293edd6cc921eba1563`。只改 `MomentWhisperUI.js`，新增定向单测 `MomentWhisperUI.d1RiseSidePlacement.test.js` 与本记单。未改 D1 引导文案，未隐藏引导条，未动 `ISSUE_LEDGER.md`。本项单独跟踪，不并入已消失的 #23。

## 根因
- 1440×900 `/?product=1` 正式静坐开始约 1 秒：D1 引导条 `[349.5, 104, 1090.5, 141.4]`，低语 `Sitting quietly together.` `[633.5, 104, 806.5, 139.7]`。
- `resolveMomentWhisperTop` 已经算出应把低语放到引导条下方，实测内联样式是 `top: 149.4px`。
- 宽屏 Focusing 时 SC-04 规则 `body.ft-home-layout-v2:not(.ft-home-v2-phone):not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) #moment-whisper` 用 `top: calc(var(--ft-home-v2-topbar-h, 48px) + 56px) !important` 把低语钉在 104px。普通内联 `top` 盖不过 `!important`，所以计算样式仍是 `104px`，低语继续压在引导句中段。
- 直接落到引导条下方会压到阿寅耳朵：引导条底边约 141，耳朵约从 160 开始，低语高约 36，中间放不下。

## 改动
- 当可见引导条是 `d1-rise` 且低语的基准位置与它重叠时，把低语放到中央舞台左侧、引导条下方 8px。
- 该 `top` 用内联 `!important` 写出，才能盖过 SC-04 的 `!important`。不改 `homeLayoutV2ResponsiveZIndexFix.js`。
- 侧移时清掉居中用的 `translate(-50%)`。页面上其它 style 变更会让 transform 过渡停在 `currentTime 0`，所以侧移期间关掉过渡，并用 `transform: none !important`。
- 引导条消失或不再重叠后，恢复原来的 left / transform / transition。
- 观察器同时看 style / class / hidden / data-hint-id，引导条被平移后会重算。自己改样式时先断开观察器，避免循环。
- 其它分步引导仍走原来的“移到引导条下方”。

## 验证
- 双 Node 定向单测：`MomentWhisperUI.d1RiseSidePlacement.test.js`、`MomentWhisperUI.steppedHintClearance.test.js`、`MomentWhisperUI.welcomeBubbleClearance.test.js`。
- 1440×900 EN/JA 正式静坐开始约 1 秒实拍。

## 历史手工测试项核对

| 原话 | 本轮 | 判定 |
|---|---|---|
| 正式静坐开头，D1 Rise 引导「Need to stand up for a moment? Press Rise. You can come back and sit again whenever you like.」与低语「Sitting quietly together.」重叠；JA「静かに、並んで坐る。」同样盖住引导句中段 | EN 引导句完整可读，低语在舞台左侧、引导条下方，与引导文字重叠面积 0。JA 同样。 | 已解决（模拟点击结论；未标已验） |
