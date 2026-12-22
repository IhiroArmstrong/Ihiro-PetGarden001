---
ledger: 'SCENARIO_TESTS Phase 1 · 纯 UI 排版/对比度 P2 小修（左栏 WHERE YOU ARE 底部裁切 / How Shall We Sit? 三卡说明省略号 / Reflection 与 ? 简介卡透底）'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p1-ui-clipping-and-contrast

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `d31dc5d94`。只改纯 UI 样式，未动 Begin Practice 逻辑与 Thought Drop 可见性；未动 `ISSUE_LEDGER.md`。

## 改动
1. 左栏 `WHERE YOU ARE`（`homeLayoutV2DesignFreezeSkeleton.js`，仅 desktop）：1280×800 下内层滚动视口底边落在「What you want to practice」标题中间（标题 677.2–697.1，视口底 683），只露出字顶。回收卡片底部留白 14→6px、卡片 body 底部留白 14→2px，视口底边下移到 703，落在标题（底 697.1）与下一行「No goals here yet」（顶 705.1）之间的空隙。
2. `How Shall We Sit?` 三卡（`CompanionModePicker.js` + `homeLayoutV2ResponsiveZIndexFix.js`）：桌面横排时说明文字原为 2 行 `-webkit-line-clamp` 截断；去掉截断改为自然换行，并在三卡面板展开时把 v2 居中 dock 由 400px 加宽到最多 600px（仍限制在中间栏内并保持居中）。
3. Reflection 卡（`TigerReflectionMoment.js`）与 `?` 简介卡（`OnboardingHintsUI.js` `.onboarding-app-purpose`）：底色由玻璃 `GLASS_FILL`（rgba(255,252,245,.62)）改为同色系近不透明 `rgba(255,252,245,.96)`，保留原描边/圆角/阴影/模糊，阿寅与气泡不再透出压字。
   - 后续调整（PR #2407 CI `glass-card-visual-guardrail` 失败修复）：两张卡底色透明度 `0.96 → 0.90`，改为 `rgba(255,252,245,.90)`。原因：A13 护栏 `isOpaqueCreamPlateRgb` 把 `a >= 0.93` 的浅米白底判为不透明奶油板，`isWarmSanctuaryGlassRgb` 要求 `a < 0.93`；`0.90` 严格小于 `0.93`，配合原有 blur 仍保持高对比。

## 验证
- 定向单测 `CompanionModePicker` / `TigerReflectionMoment` / `homeLayoutV2DesignFreezeSkeleton` / `homeLayoutV2ResponsiveZIndexFix` / `onboardingPurposeWhySamatia` / `purposeCardTipLayout` / `wideReflectionCardMaxHeight` / `homeLayoutV2LeftLive`：49/49 通过。
- `npm run check:bundle-prepush`：8/8 通过。
- 1280×800 Chromium `/?product=1`：左栏标题完整显示；EN 与 JA 三卡说明 `scrollWidth==clientWidth`、`scrollHeight==clientHeight`，无截断；两张浮层卡计算底色为 `rgba(255, 252, 245, 0.96)`，截图中背后阿寅不再透出。模拟测试 ≠ 人工已验。
