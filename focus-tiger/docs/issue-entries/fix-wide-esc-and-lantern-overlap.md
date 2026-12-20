---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-19
---

# fix/wide-esc-and-lantern-overlap · 宽屏闲置灯火叠字 / 陪坐越界 + Quiet Together 与 Companion 三选一 Esc 关闭

基线 `origin/develop` `b8c166f76`（派单时预期 `e67989466`，其后 develop 仅新增 growth-journey 数据、营销站与文档，未触及本刀 3 处）。分支 `fix/wide-esc-and-lantern-overlap`，只打 bundle，未 push、未开 PR。只考虑新用户；只针对 Mac 宽屏（1440×900）。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因与改动

| # | 问题 | 根因 | 改动 |
|---|---|---|---|
| 1a | 1440 闲置首页 `debugLanterns=1&debugBesideSeats=3&debugBesideGold=2`：「3 are sitting quietly.」与「Whenever you are ready.」重叠 | 宽屏 v2 把 `#quiet-together-lanterns` 居中放在 `bottom: --ft-v2-bottom + 108px`，其说明文字正好落在居中的首页问候语同一行 | `src/ui/homeLayoutV2ResponsiveZIndexFix.js`：desktop/tablet 规则改为靠舞台卡左内侧（`pad + --ft-v2-side + 52px`），`transform: none`，左对齐；纵向位置不变 |
| 1b | 最左侧陪坐轮廓略出舞台卡米色内缘 | desktop/tablet `.focus-circle-beside-seats` 左偏 `+16px`，落在中央列外框与米色内卡之间 | `src/ui/FocusCircleBesideSeatsChrome.js`：`+16px` → `+48px`，最左轮廓进入米色内缘约 9px |
| 2 | Quiet Together 面板按 Esc 不关闭 | 未接入 `overlayEscapeStack` | `src/ui/QuietTogetherPanelUI.js`：打开时 `pushOverlayEscapeLayer({ id: 'quiet-together-panel' })`，关闭 / 销毁时释放，对齐 My circle |
| 3 | Companion 三选一「How Shall We Sit?」按 Esc 不关闭 | 同上 | `src/ui/CompanionModePicker.js`：`_syncExpanded()` 展开时入栈（dismiss 只调 `hide()`，不开始练习），收起时释放；`dispose()` 释放 |

单测：新增 `src/ui/wideEscLanternOverlap.test.js`；`src/ui/focusCircleBesideEscUiBoundaries.test.js` 同步 `+48px`。

未触碰保护模块（`GROWTH_JOURNEY*` / 五阶段条、`practiceAggregate.js`、`WhySamatiaDeckUI.js`、`PracticeStudyFirstSitInviteUI.js`、`TodayDirectionOptionsBannerUI.js`、help-center KB）。

## 验证

- 定向单测：`wideEscLanternOverlap` / `focusCircleBesideEscUiBoundaries` / `homeLayoutV2ResponsiveZIndexFix` / `CompanionModePicker` / `QuietTogetherLanternsChrome` / `quietTogetherFocusCircleZIndex` → 21/21 通过。
- 1440×900 `/?product=1` 模拟点击：叠字分离、陪坐在卡内；Quiet Together Esc 关闭；三选一 Esc 关闭且仍在闲置首页（Begin Practice 仍在）。SC-15：加目标 → 导出 → 导入 → Confirm overwrite and import → 重新打开后目标仍在。
- 模拟测试 ≠ 账本人工验收已通过。
