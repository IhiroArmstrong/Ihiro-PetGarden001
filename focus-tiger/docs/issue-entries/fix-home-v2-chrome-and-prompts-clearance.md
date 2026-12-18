---
ledger: 独立bug · Home Layout v2 常驻 Chrome 与提示条避让（Wave 10-A）
kind: progress
status: 跟进中
updated: 2026-12-18
---

Home Layout v2（`375×812` / `768×1024` / `1280×800`）三端摸底与实测确认 8 个常驻 Chrome/提示条仍沿用旧版画布坐标，缺 `body.ft-home-layout-v2` 避让规则：
1. `AwakenInviteUI`、`SeasonalThemeChromeUI`：`top: 12px` 压入或被 48px 顶栏遮挡，且窄屏下 `#ui-overlay` 未抬升。
2. `EmailJourneyEmptyLibraryChipUI`、`SoftUpdatePromptUI`：375 窄屏与底部三球/标签重叠且不可点，768/1280 压住 `Begin Practice` 或左栏底端。
3. `FocusCircleBesideSeatsChrome`、`FocusCirclePresenceChrome`、`FocusCircleWitnessChrome`、`MindflowNebulaChromeUI`：768/1280 下 `left: 16–18px` / `right: 12px` 压在左右栏卡片上。

本支在 8 个独立 UI 文件内补齐 `body.ft-home-layout-v2` 三端避让与 `Z.*` 令牌层级，零裸 z-index 字面量，不触碰其余文件与账本。模拟测试不等于账本人工验收，未标已验。
