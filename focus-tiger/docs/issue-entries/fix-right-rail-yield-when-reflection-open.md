---
ledger: 宽屏首页：反思卡 / 专注前置选择弹层打开时，右侧主卡仍可点，打开的面板叠在其下方并遮挡关闭按钮；Guided Meditation 播放页底部辅助按钮文字偏浅
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/right-rail-yield-when-reflection-open

状态：**跟进中**（未标已验；未做浏览器模拟点击复测）。基线 `origin/develop` `16e75567f`。来源：P2 批次 E 宽屏 1280×800 `/?product=1` 走查。未改 `main.js`、`ISSUE_LEDGER.md`。

## 根因

- 宽屏 v2 右侧主卡列（`#ft-home-v2-skeleton-right-list`）在 body 侧栏层，反思卡 `#tiger-reflection-moment`、时长选择 `#focus-duration-picker` 等居中弹层不覆盖右侧，右侧主卡仍可点击。
- 点击经 `homeLayoutV2DesignFreezeSkeleton.js` → `activateHomeLayoutV2RightEntry(proxy)` 直接打开 Thought Drop / Guided Meditation / Practice Log，新面板叠在弹层下方，可能遮住弹层的关闭 / Continue。

## 改动

- `src/ui/homeLayoutV2RightWire.js`：新增 `isBlockingPracticeOverlayOpen(doc)`，在 `activateHomeLayoutV2RightEntry` 入口判断；以下任一弹层已挂载且可见（非 `hidden`、非 `aria-hidden="true"`、非 `display:none` / `visibility:hidden`）时直接返回，不触发右侧动作：
  - `#tiger-reflection-moment`（反思卡）
  - `#focus-duration-picker`（时长选择）
  - `#arrival-practice`（Arrival 前置）
  - `#micro-ritual`（一分钟呼吸）
  - `.session-start-dock__panel`（陪伴模式选择面板，常驻，靠 `hidden` 判断）
  这些根节点打开时创建、关闭时移除（陪伴面板除外），所以关闭后右侧点击自动恢复。无 document 的环境（单测）返回 false，行为不变。
- `src/ui/GuidedMeditationUI.js`：播放页 `.guided-meditation__player-actions` 内的 ghost 按钮（Previous step / Next step / Voice guidance / Back to list）与面板 Close 的文字色由 muted `#6b5f52`（卡面实测约 4.5:1）改为更深的次级墨色 `#52473b`（约 6.6:1）；开始前页的 Back 仍保持 muted。
- `src/ui/homeLayoutV2RightWireBlockingOverlay.test.js`：新增定向单测（无弹层正常打开、反思卡打开被拦、时长选择打开被拦、Arrival / 陪伴面板打开被拦、hidden / aria-hidden 不拦、关闭后恢复、选择器与 teardown 契约、Guided 样式契约）。

## 验证命令

见回报：定向 `node --test`、`npm run docs:check`、`npm run docs:consistency-check`、`node scripts/check-test-weakening.mjs --base origin/develop`。
