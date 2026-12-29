---
ledger: T147-K1a Personal Growth Portfolio / My Year of Becoming：本地只读聚合引擎 + 隐私勾选预览面板
---

# feat/t147-k1a-growth-portfolio-core-preview · T147-K1a

分支 `feat/t147-k1a-growth-portfolio-core-preview`，基线 `origin/develop` `dbaa3861d0b80110fb3033fae556b3297ebf1288`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。本刀只提供聚合引擎与预览面板组件，入口挂载留给 T147-K2。

## 改动
- `src/core/growthPortfolio/`（`growthPortfolioTimeRange.js`、`growthPortfolioReaders.js`、`growthPortfolioAggregate.js`、`index.js`）
  - 时间范围：`last30Days`（滚动近 30 天）、`thisSeason`（当前自然季度）、`thisYear`（当年 1 月 1 日起），`now` 可注入。
  - 默认只读来源：已确认的内在力量（`innerCapabilityStore.listInnerCapabilityTimeline`）、A Quiet Reflection 周记录、Inner Mirror 句子与变化时刻（跳过 void）、本地成长日记、本机自定义仪式（`customRitualStore.readCustomRitualLibrary`）、练习日（直接只读 `focus-tiger.practice-days.v1`，因为 `PracticeDaysStore` 读取时会回写旧格式）。
  - 预留可注入钩子 `readClarityMoments`（T146-K1）与 `readQuietWisdomCards`（T153-K2），本刀不 import 这两个模块。
  - 每个读取都包在 try/catch 中，缺失或损坏的存储返回空列表。
  - 危机过滤：对每条内容的全部文字字段复用 `isInnerMirrorCrisis`；已标记危机、任一字段命中、检查抛错或检查器不可用时一律排除（fail-closed）。
  - 默认 100% 私密：选择集只存在内存中，初始为空；提供 `createPortfolioSelection` / `togglePortfolioItem` / `selectAllPortfolioItems` / `clearPortfolioSelection` / `prunePortfolioSelection` / `getSelectedPortfolioItems`。无分数、排名、连续天数。
  - 不写 localStorage、不新增键、不联网、不 import UI。
- `src/ui/GrowthPortfolioPreviewUI.js`：宣纸暖米毛玻璃预览面板（`rgba(255, 252, 245, 0.90)` + `blur(18px)`），时间范围切换、逐条勾选保留/隐藏、已保留计数、全部保留/全部不保留、温和空态；`onExportPng` / `onExportPdf` / `onShare` 仅在传入时显示，回调参数为 `{ range, portfolio, selectedItems }`，未勾选时按钮禁用。Esc 走 `overlayEscapeStack`，层级 `Z.SUPPORT_MODAL`，点击背景关闭并恢复焦点，按钮用 `buttonStyles.js`，JA 短语断行。
- `src/locales/slices/growth-portfolio.json`：独立 EN / JA / ZH 切片。
- 附聚合引擎与面板单元测试。

## 边界
纯新增文件。不改 `GrowthJourneyDetailUI.js`、`desktop/*`、`localStateKeys*`、`localBackupStorageRegistry.js`、`src/core/customRitual/*`、冻结主语言 JSON、`localeSliceModules.js` 或 `docs/Z_INDEX.md`。
