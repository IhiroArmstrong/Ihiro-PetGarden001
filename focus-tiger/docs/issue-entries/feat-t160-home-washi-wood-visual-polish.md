# T161-K1 · 首页禅意和纸木质视觉和谐化

- **Branch**: `feat/t160-home-washi-wood-visual-polish`
- **Base**: `07ca2e834d67a536869f44d02c41b20e943b1ac4`
- **Date**: 2026-12-30
- **Status**: 实现完成，待人工验收（不标已验）

## 摘要

T161-K1：首页禅意和纸与木质视觉和谐化，并抽出可复用的和纸木质主题令牌，统一顶栏与展开下拉。文件名与分支名沿用创建时的 `t160` 前缀，任务编号已改为 T161-K1。

## 范围

按美术参考图四块落地首页：半透明和纸、木质与障子框、专属自然图标、通透留白。并抽出全站可复用的 `washi-wood-theme.css` 令牌与基础面板类，供后续全站铺开（原称 T160-K2，随编号调整）铺到二级面板。本刀不改二级功能面板本身。

保留现有 EN/JA/ZH 文案、DOM id/class 与 E2E 选择器。底部主按钮保持暖赭金渐变。

## 改动

- 新增 `focus-tiger/src/styles/washi-wood-theme.css`，由 `index.html` 全局引入。白天暖白和纸，夜晚跟随 `#ft-zen-space-backdrop[data-night-backdrop='true']` 换成暖烛光宣纸。
- 新增 `focus-tiger/src/ui/homeWashiWoodVisualPolish.js` 与 `homeZenWashiIcons.js`，由 `homeLayoutV2ZenSpacePolish.js` 在 T156 之后注入，不改 `main.js`。
- 左栏细木框 + 障子细线分隔；右栏上下细木横梁与木框；右栏五卡换成暖色圆形徽章自然 SVG（静坐、水滴、颂钵、手卷、叠石）并保留轻 `›`。
- 顶栏胶囊、Language 面板与 More / Favorites 菜单统一和纸木框。Yin 欢迎气泡同步和纸质感。
