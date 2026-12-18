---
ledger: 768×1024 平板首页常驻布局拥挤、Begin Practice 变形与左栏 Practice Paper 裁切
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/768-tablet-home-layout-clearance

状态：**跟进中**（未标已验；模拟测试不等于账本人工验收，未标已验）。基线 `origin/develop` `87faf838`。Wave 7-C / P1 根因 T3。只改 `src/ui/homeLayoutV2DesignFreezeSkeleton.js`、`src/ui/OnboardingHintsUI.js`，新增单测与本片；未动顶栏、`homeLayoutV2ResponsiveZIndexFix.js`、`NarrowIdleShell.js`、`WideIdleMoreMenu.js`、语言包与 `ISSUE_LEDGER.md`。

## 根因与改动（全部收束在 `body.ft-home-v2-tablet`，即 480–899px）

1. **Begin Practice 变形**：按钮宽 = 中栏宽 × 0.359、高 = 舞台高 × 0.093。768×1024 中栏窄而舞台高，得到 148×81.8 的肥厚椭圆。平板档改为 `width/height: auto`、`min-height: 56px`、`padding: 0 30px`、`white-space: nowrap`、`border-radius: 999px`，并按原高度差把按钮垂直居中回原位置。修复后 194.7×56。
2. **左栏 WHERE YOU ARE 底部 Practice Paper**：Where 卡片内容区 `padding-top` 28px → 8px（与宽屏同），卡片 padding 16px → 12px，goals/notebook/paper 分段 `margin-top/padding-top` 12/10 → 8/8；滚动区加 `padding-bottom: 12px; scroll-padding-bottom: 12px`。Practice Paper 标题由 y≈896 上移到 y≈854，首屏能看到标题和首句；区块整体高约 285px，平板左栏剩余高度不足以在首屏完整放下，在左栏内滚动到底后完整可见，`Sit & Breath` 可点击展开。
3. **目标输入框占位符**：平板档输入框字号 16px → 13px、左右 padding 10px → 8px，卡片左右 padding 收窄，输入框宽 163.7 → 171.7。可见文字由 “A short line about w” 增加到 “A short line about what yo”。占位符全文在 16px 下约 319px 宽，左栏约 200px 宽，无法在不改文案的前提下完整显示（未改语言包）。
4. **? 帮助浮层 `#onboarding-app-purpose`**：浮层按停放的帮助按钮定位，768 下 left≈262、宽 320，右缘 582 压进右栏（右栏左缘 556.3）约 26px。`_positionPurposeCard()` 在 `ft-home-v2-tablet` 且右栏可见时，把浮层右缘限制在右栏左缘 − 8px 以内。修复后浮层 x 228–548，距右栏 8.3px，未溢出视口。未新增 z-index。

曾尝试平板档加宽左右栏以显示更多占位符，但中栏变窄后顶部问候气泡会压进右栏 “Sit with Yin”，已撤回，左右栏宽度保持原样。

## 验证

- 单测：新增 `src/ui/tabletHomeLayout768Clearance.test.js`（5 条）+ `homeLayoutV2DesignFreezeSkeleton` / `homeLayoutV2` / `homeLayoutV2LeftLive` / `homeV2Where*` / Onboarding purpose 相关，共 53/53 通过。
- `check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check`、`npm run build` 通过。
- 三端 `/?product=1`（vite preview）：截图与指标在 `/workspace/verify-768-tablet-home-layout/`。375×812 与 1280×800 的 Begin Practice、输入框字号、? 浮层位置与修复前一致。

模拟测试不等于账本人工验收，未标已验。
