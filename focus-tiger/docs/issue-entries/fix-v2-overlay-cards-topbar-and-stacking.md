---
ledger: Home Layout v2 剩余浮层与提示卡族被 48px 顶栏、左栏与窄屏底栏遮挡裁切
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/v2-overlay-cards-topbar-and-stacking

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `87faf838`。本刀为 Wave 9-M 同根因合并修复，仅改动 6 个白名单独立 UI 文件、新增回归单测与本记录，未碰 `ISSUE_LEDGER.md` 及任何已就绪/在途包文件。

## 根因

1. **`#ui-overlay` 层叠上下文低于 Home Layout v2 壳体**：`#ui-overlay` 处于 `z:10`（`Z.UI_OVERLAY`），而 v2 左/右栏（`#ft-home-v2-left` / `#ft-home-v2-right`）在 `body` 上为 `z:12`、48px 顶栏为 `z:14`、窄屏提示/CTA 为 `z:16`，导致挂载在 `#ui-overlay` 的 `WorkEndInviteUI`、`TransitionMomentUI`、`InAppReminderBannerUI`、`OpenEndedNudgeUI`、`CalmActionArriveCardUI` 在三端被壳体压住，按钮不可点。
2. **48px 顶栏与左栏定位碰撞**：
   - `WorkEndInviteUI` 与 `TransitionMomentUI` 在非窄屏下通过内联 `homeClearanceTopCss()` 落到 `top: 12px`，被 48px 顶栏切去上半部（`TransitionMomentUI` 几乎完全隐藏）。
   - `InAppReminderBannerUI` 在桌面与平板仍为 `top: 16px`，整条被 48px 顶栏压住且 768 下关闭 `×` 被顶栏工具区挡住。
   - `OpenEndedNudgeUI` 固定 `left: 18px; top: 108px`，三端全部埋在 `Calm` / `TODAY` 卡片背后，`Stay` 与 `Hide these notes` 均无法点击。
   - `CalmActionArriveCardUI` 在 375×812 下 `bottom: 220px` 与 `Whenever you are ready.` 文字重叠且底边被 `Begin Practice`（z:16）压住。
3. **窄屏模态层级低于窄屏底栏**：`MustardSeedSealCardUI` 虽挂在 `document.body`，但卡片 `Z.GLASS_CARD(18)` 与遮罩 `Z.OVERLAY_DIM(17)` 低于 `#ft-narrow-idle-shell`（`Z.NARROW_SHELL(30)`），在 375×812 下 `Save image` 与 `Continue` 两个按钮被窄屏底部入口遮挡不可点。

## 改动

- `focus-tiger/src/ui/WorkEndInviteUI.js`：v2 下挂载期间通过 `:has(#work-end-invite)` 将 `#ui-overlay` 抬升至 `Z.OVERLAY_DIM(17)`，移除 v2 下的内联 `homeClearanceTopCss()` 并用 `calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 12px)` 避让 48px 顶栏。
- `focus-tiger/src/ui/TransitionMomentUI.js`：同上抬升 `#ui-overlay` 至 `Z.OVERLAY_DIM(17)`、v2 下避让 48px 顶栏并限制平板安全宽度 `min(312px, calc(100vw - 32px))`。
- `focus-tiger/src/ui/InAppReminderBannerUI.js`：仅在 `:has(#in-app-reminder-banner.is-visible)` 可见时抬升 `#ui-overlay` 至 `Z.OVERLAY_DIM(17)`，v2 下统一避让 48px 顶栏并限制 `max-width: min(320px, calc(100vw - 32px))`。
- `focus-tiger/src/ui/OpenEndedNudgeUI.js`：挂载期间抬升 `#ui-overlay` 至 `Z.OVERLAY_DIM(17)`，v2 下居中定位于 48px 顶栏下方 `+14px`（彻底避开左栏 `Calm`/`TODAY` 卡片）。
- `focus-tiger/src/ui/CalmActionArriveCardUI.js`：375 手机档挂载期间抬升 `#ui-overlay` 至 `Z.OVERLAY_DIM(17)`，并将 `bottom` 抬至 `max(292px, calc(env(safe-area-inset-bottom, 0px) + 276px))`，落于阿寅舞台下缘、`Whenever you are ready.` 上方。
- `focus-tiger/src/ui/MustardSeedSealCardUI.js`：窄屏 `body.ft-narrow-shell` 下将遮罩升至 `Z.JOURNEY_LOG_DIM(31)`、卡片升至 `Z.NARROW_STAGE(32)`，高于 `Z.NARROW_SHELL(30)`。
- `focus-tiger/src/ui/v2OverlayCardsTopbarAndStacking.test.js`：新增 6 条回归单测，全部使用 `Z.*` 令牌（零裸 z-index 字面量）。

## 同期摸底其余 4 个白名单 UI（三端无 P0/P1，未改动）

- `CalmActionRecoverCardUI.js`、`FocusAwarenessCardUI.js`、`ActiveRecoverAnchorUI.js`、`BadgeAwardMomentUI.js` 在 375×812、768×1024、1280×800 三端均可见、核心交互正常、0 报错。

## 验证与 4 维度结论（`/?product=1`，Playwright Chromium，截图存 `/workspace/verify-wave9m-overlays/`）

1. **Bug**：无。6 个修复 UI 在 375×812、768×1024、1280×800 三端全部 5/5 边界探针命中 `SELF`，全部按钮（`Yes`/`Not now`/`×`/`Stay`/`Hide these notes`/`Save image`/`Continue`）均 `ok: true` 且真实鼠标点击生效，关闭后 `#ui-overlay` 自动回落 `z:10`；三端 0 console error / 0 pageerror。
2. **体验**：各类轻提示、提醒横幅、长坐提醒、抵达卡与芥子印卡弹出即清晰可读、按钮直达无拦截，关闭流畅。
3. **UI 排版/样式**：三端清晰避让 48px 顶栏、768 左右栏与 375 窄屏底栏/CTA，无文字重叠或边缘裁切。
4. **是否可接受**：就本刀范围而言，**可以接受**。（模拟鼠标点击测试不等于账本人工验收「已验」，未标已验。）
