---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-abc-samatia-menu-title · 5173 A / B / C 批 + 主菜单抬头 Samatia

本支修 5173 批量测试 **A 批（第 1、2 项）、B 批（第 3 项）、C 批（第 4、5、6 项）**，以及 Armstrong 2026-12-17 16:19 拍板的「主菜单展开抬头改 Samatia」。基线 `origin/develop` `ffaf24d8`。不改 `ISSUE_LEDGER.md` 已有行。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## 逐项

| 项 | ffaf24d8 现状 | 本支处理 |
|---|---|---|
| 1 头顶 message 被顶栏挡住 | 吹花欢迎气泡 `#flower-blow-welcome-bubble` 挂在 `#ui-overlay`（z10），宽屏 `top` 约 12px；首页 v2 顶栏在 body 上 z14、高 48px，盖住气泡。 | `FlowerBlowWelcomeBubbleUI` 注入样式：v2 下气泡 `top` 取「原 clearance」与「顶栏高 + 间距」的较大值（`!important` 覆盖内联 top）。窄屏（≤479px）保留原 ActionBar clearance（66px）。 |
| 2 第二个头顶提示闪一下就没了 | 第二个头顶提示是 Idle 摸头提示「Try touching or tapping Yin's head」（`#idle-yin-tap-anchor` 内）。吹花序列播完后 `syncIdleYinTap()` 显示它；约 `CAPCUT_DISSOLVE_MS + 250` 后 `scheduleFirstCardOffers` 打开冷启动目标卡「What would you like to do today?」，目标卡 `blocksIdleYinTap: true`，`onOpen` 触发 resync，提示被收起但未记为已看。所以只闪一下。 | `shouldShowIdleYinTapHint` 新增 `firstCardPending`：产品壳且冷启动目标卡仍会自动弹出（未看过）时不显示摸头提示；目标卡关闭后 resync 再显示。`main.js` 只在原有一行内追加参数，行数不变。 |
| 3 What Samatia is 字体 | `.onboarding-app-purpose` 写死衬线（Iowan Old Style … Georgia, serif）。 | 改为 `var(--font-family, "Nunito", "Noto Sans SC", system-ui, sans-serif)`。其他衬线面（wellness / privacy sheet）未动。 |
| 4 左栏耳朵与 Thought Drop 重复 | `#confide-ear-chrome` 仍在代码中；Web `?product=1` 因 Confide web mount 关闭本就不显示，Electron 会显示；旧三栏布局用 CSS 隐藏它，但 v2 不开三栏。窄屏 ActionBar 另有 `#ft-narrow-confide-btn`。 | v2 下用 CSS `display: none !important` 隐藏这两处旧耳朵入口。没有物理删除组件，因为 Electron Confide、入口信号登记和相关单测仍引用它。 |
| 5 Where you are 指南针比问号低 | `.ft-home-v2-where-head` 为 `display:flex; align-items:center`，两个按钮同为 40×40、`inline-flex` 居中。代码上看已在同一水平线。 | 未改，待宽/窄屏截图确认。 |
| 6 右栏 Sit with Yin 打开 Quiet Together | `HOME_V2_SKELETON_RIGHT_ROWS` 的 Sit with Yin 行 `proxy: 'quiet-together'`，点击经 `proxyMenuItem` 打开 Quiet Together。 | `activateHomeLayoutV2RightEntry` 遇到 `quiet-together` 时改为点击 `#btn-focus`（与 Sit 球同一路径，进入 Arrival practice）。行的显示条件仍按原 proxy 判断，未改。 |
| 主菜单抬头 | `WideIdleMoreMenu` 展开菜单可见抬头 `sheetTitle` 根层显示 `t('WIDE_MORE_ARIA')`（"More sit options"）。 | 根层可见抬头改为 `Samatia`，并给抬头按钮 `aria-label` 保留 `WIDE_MORE_ARIA`；分组列表层仍显示分组名。菜单与 ⋯ 按钮的 `aria-label` 不变。 |

## 本地验证

- 相关单测（WideIdleMoreMenu、homeLayoutV2*、HomeThreeZoneUI、ConfideEarChromeUI、privacyNoticeCopy、purposeHoverGrace、IdleYinTap*、desktopCompanionL1、overlaySlot*、新增 `fix5173AbcSamatiaMenuTitle.test.js`）：通过。
- `npm run audit:entry-signal-lint`：OK。
- `npm run docs:check`：OK。
- `npm run build`：通过。
- `src/main.js`：7654 行 → 7654 行。
- 未跑全量单测与全量 E2E。宽/窄屏 `/?product=1` 模拟点击验证另行进行。
