---
ledger: Wave 12-L · 高频主交互 UI 面板运行时边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

分支 \`fix/journey-companion-art-memory-ui-boundaries\`，基线 \`87faf838b6a380f737643134c88e61434076db81\`。只交付 bundle，未 push、未开 PR、未标已验。

## 体检范围（8 个文件）

GrowthJourneyDetailUI / CompanionModePicker / JourneyLogUI / WorkEndPreferenceUI / ArtCollectionPanelUI / LocalPracticeDataUI / WeeklyPracticeHeatmap / YinPersonalMemoryUI。

## 已修 P1（浏览器禁用站点数据时读取 \`localStorage\` 抛 SecurityError）

- \`JourneyLogUI.js\`：构造函数 \`handlers.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)\` 在未传 storage 时求值全局 \`localStorage\` 抛错（main.js 以 \`{}\` 构造）。改为文件末尾 \`defaultLocalStorageOrNull()\`（try/catch 返回 null）。
- \`LocalPracticeDataUI.js\`：同样的 \`??\` 默认回读，改为 \`defaultLocalStorageOrNull()\`。
- \`YinPersonalMemoryUI.js\`：\`_styleStorage()\` 直接返回 \`localStorage\`，构造函数 \`_refresh()\` 即调用；改为 \`defaultLocalStorageOrNull()\`。
- \`ArtCollectionPanelUI.js\`：\`_ownedPieces()\` 调用 \`visibleYinArtOwnershipFromPage()\`，其内部读 \`globalThis.localStorage\`（\`core/yinArtCollection.js\`）未兜底，构造函数 \`_refreshTexts()\` 即抛错；在本文件末尾加 \`readVisibleArtOwnershipFromPageOrEmpty()\` 兜底为空对象。

四处均只改原有一行，新增 helper 放在文件末尾，原有行号零漂移。

## 未改（无明确 P0/P1）

- \`GrowthJourneyDetailUI.js\`：\`_storage()\` 已有 try/catch；监听/RAF/隐藏定时器均有对应清理或 \`_open\` 守卫。
- \`CompanionModePicker.js\`：存储读写已 try/catch，\`dispose()\` 解绑 pointerdown 与 locale 订阅。
- \`WorkEndPreferenceUI.js\`：\`dispose()\` 解绑 pointerdown、dock resize、flash 定时器与 locale 订阅。
- \`WeeklyPracticeHeatmap.js\`：\`destroy()\` 退订导入刷新；\`dispose()\` 置空 root 后回调有 \`!this.root\` 守卫。

## 白名单外连带风险（未改）

- \`LocalPracticeDataPanelUI.js\` 构造时以 \`storage: globalThis.localStorage\` 传入，受限存储下仍在调用方抛 SecurityError（Playwright 实测仍复现）。
- 产品页 \`/?product=1\` 在禁用 localStorage 时启动阶段更早就失败（\`core/focusDuration.js\` \`browserLocalStorageOrNull\`、\`locales/i18n.js\` \`bootLocaleFromPreference\`），上述面板在整页启动路径上暂不可达；本刀修复保证这些面板被单独构造/刷新时不再抛错。

## 验证

- 新增 \`src/ui/journeyCompanionArtMemoryStorageBoundaries.test.js\` 6 条：修复前 4 条失败（SecurityError），修复后 6/6 通过。
- 相关现有单测 + 新增回归共 45/45 通过（基线 39 条）。
- Vite + Playwright：禁用 localStorage 下逐模块构造，修复后 JourneyLogUI / YinPersonalMemoryUI / LocalPracticeDataUI / ArtCollectionPanelUI 均 ok，显式传入 storage 仍被保留。
