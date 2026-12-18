---
ledger: WhySamatiaDeckUI 冷启引导卡在其他面板打开时让位、关闭后恢复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/why-samatia-deck-yield-open-panels

状态：跟进中。模拟测试不等于账本人工验收，未标已验。

## 问题

首次访问冷启动弹出 `WhySamatiaDeckUI`（"A quieter desk"）后，用户未点 Skip 就打开其他面板（Sign in、Help Center 等）时，引导卡仍浮在屏幕上，压住打开面板的下部操作区。

## 修复（仅 `focus-tiger/src/ui/WhySamatiaDeckUI.js`）

- 引导卡 open 期间用轻量 `MutationObserver` 观察 `document.body`（childList + hidden/style/class/aria-hidden/aria-modal/id/open），microtask 合并后判定是否有可见竞争面板。
- 竞争面板：任意可见 `[aria-modal="true"]`，加上 `practice-study-consent-panel`、`honesty-check-in`、`arrival-practice`、`help-center`、`practice-marks-panel`、`guided-meditation`、`daily-noticing-card`、`ground-exercise-choice`、`email-journey-restore-panel`、`custom-rituals-library-panel`、`onboarding-app-purpose`、`language-preference-panel`、`ft-narrow-options-drawer`、`ft-wide-more-menu`。排除 deck 自身 `#why-samatia-deck-card` 与 `#why-samatia-deck-backdrop`。
- 可见性：自身及祖先均不得有 `hidden` / `aria-hidden="true"` / `display:none` / `visibility:hidden` / `opacity:0`（Honesty、Arrival 以 inline opacity 显隐），有布局时还需非零尺寸。
- 让位：卡片与 backdrop 暂隐（`hidden` + 去掉 `is-visible` + `aria-hidden="true"`；因 `.why-samatia-deck-card { display:flex }` 会覆盖 UA `[hidden]` 规则，另加 inline `visibility:hidden; opacity:0`），`_open` 保持 true，不写 cold-start seen、不算 Skip；让位期间忽略 Escape / 滚轮，避免误 Skip。
- 恢复：竞争面板全部关闭后，若未 Skip / close / destroy，则恢复卡片与 backdrop。
- 计划弹出时若已有竞争面板打开：`open()` 直接进入 yielded，不闪现。
- `close()` / `destroy()` 断开 observer；Skip 后不再恢复。
- 只在状态真正变化时写 DOM，避免 observer 自触发循环。未新增原始 z-index 字面量。

## 验证

- 新增 `src/ui/whySamatiaDeckYieldOpenPanels.test.js` 8 条 + 既有 WhySamatia 相关单测，共 16/16 通过。
- `check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check`、`npm run build` 通过。
- `1280×800` / `375×812` `/?product=1`（vite preview）：Sign in / Help Center 打开时引导卡让位，面板按钮命中自身；关闭后引导卡恢复；Skip 后开关 Sign in 不再出现。
- 已知范围外现象：`1280×800` 下 deck backdrop（z 17）盖住顶栏（z 14），引导卡显示期间鼠标点不到顶栏 Sign in，只能 Tab + Enter 打开；375 顶栏 z 32 不受影响。本刀未改。

未 push、未开 PR、未标已验。
