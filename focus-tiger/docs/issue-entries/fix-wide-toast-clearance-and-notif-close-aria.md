---
ledger: 宽屏首页夜间陪伴提示与 Begin Practice 避让 / 站内通知中心关闭按钮 aria-label
kind: fix
status: 跟进中
updated: 2026-12-27
---

# 宽屏底部提示避让 Begin Practice + 通知中心关闭按钮读屏名称

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `5cafaa0ad`。不标已验，不替 Armstrong 拍板。

## 1. Testie T22：1440×900 首页夜间回访提示叠在 Begin Practice 上缘

**根因**：`MindfulAcknowledgeToast` 底部摆放使用共享 `homeClearanceBottomCss()`，宽屏固定 `bottom: 135px`（`WIDE_COPY_BOTTOM_PX` = 36 + 83 + 16，按旧的 Sit 球 dock 计算）。首页布局 v2 宽屏桌面（≥900px）里，Begin Practice 已移到中央舞台下部：`#ft-wide-home-ctas` 从 `--ft-v2-top`（56px）起、高 `100vh − 56px − 88px`，按钮 `top: 87.3%`。1440×900 时按钮上缘距视口底部约 184px、下缘约 114px，135px 的提示条底边落在按钮内部，于是叠在按钮上。

**修复**：在 `homeChromeClearance.js` 新增仅作用于宽屏桌面 v2 的样式，由 `MindfulAcknowledgeToast` 构造时注入一次（幂等 id `ft-mindful-toast-wide-begin-clearance`）：

```css
body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell) #mindful-acknowledge-toast[data-placement="bottom"] {
  bottom: calc(100vh - var(--ft-v2-top, 56px) - (100vh - var(--ft-v2-top, 56px) - var(--ft-v2-bottom, 88px)) * 0.873 + 12px) !important;
}
```

即提示条底边 = Begin Practice 上缘 + 12px 间距，随视口高度变化（1440×900 约 196px）。只改底部摆放；中置确认提示、平板与窄屏、共享 `homeClearanceBottomCss()` 的其它面板都不变；面板让位（`MINDFUL_TOAST_PANEL_YIELD_CSS`）规则未改。

## 2. Testie T20b：通知中心 × 关闭按钮 aria-label 为面板标题 Messages

**根因**：`InAppNotificationCenterUI._paintCopy()` 把关闭按钮的 `aria-label` 设成了 `t('IN_APP_NOTIF_PANEL_TITLE')`。

**修复**：改为 `notificationCloseAriaLabel()`：优先读通用 `CLOSE` 词条（目前仓库没有该键），否则读已有的 `TIP_CLOSE`（EN Close / ZH 关闭 / JA 閉じる），最后回退 `'Close'`。缺失的键先查已加载词典再调用 `t()`，避免控制台缺键警告。不改任何 locale 文件。注：zh 目前是 draft 未启用语言，运行时会保持 en，因此 zh 下读到的是 Close。

## 改动文件

- `focus-tiger/src/ui/homeChromeClearance.js`
- `focus-tiger/src/ui/MindfulAcknowledgeToast.js`
- `focus-tiger/src/ui/InAppNotificationCenterUI.js`
- 新增 `focus-tiger/src/ui/MindfulAcknowledgeToast.wideBeginClearance.test.js`
- 新增 `focus-tiger/src/ui/InAppNotificationCenterUI.closeAria.test.js`
- `focus-tiger/src/ui/uiPureHelpersWave10EdgeGuard.test.js`：原断言锁定关闭按钮 aria-label 等于面板标题，改为锁定 JA 下为「閉じる」且不等于标题
- 本记录

## 验证

定向单测（新增 2 个 + `MindfulAcknowledgeToast.panelYield` / `homeChromeClearance` / `notifMembershipDataPanelsEdgeGuard` / `panelEscapeDismissA11y` / `f144ReflectionDurationAndToastOverlap` / `inAppNotificationEntryChromeExecutable`）在 Node 24 与 Node 20.20.2 下均为 142/142 通过（含更新后的 wave10 断言）。`bundle:pack` 内的 `test:smoke` 通过。浏览器几何实测未完成：Playwright `page.goto` 在本机等待 `domcontentloaded` 超时，未能读到实际矩形。
