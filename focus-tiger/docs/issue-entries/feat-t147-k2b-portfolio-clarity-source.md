---
ledger: T147-K2b Personal Growth Portfolio：默认只读接入已合入的 Clarity Moments
---

# feat/t147-k2b-portfolio-clarity-source · T147-K2b

分支 `feat/t147-k2b-portfolio-clarity-source`，基线 `origin/develop` `26e2d94e81bbfccef546d293edd6cc921eba1563`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- `src/core/growthPortfolio/growthPortfolioReaders.js`：Clarity Moments 默认调用 `src/core/clarityMoments/clarityMomentsStore.js` 的 `listClarityMoments({ storage })`，把用户练习前后的原话映射为作品集条目。
- 只向 `listClarityMoments` 传入仅含 `getItem` 的只读适配器。不写存储、不新增 `localStorage` 键。存储缺失、损坏或抛错时返回 `[]`。
- 危机条目由存储层过滤，并在作品集读取时再次用 `isClarityMomentCrisis` 排除；聚合时继续用 `isInnerMirrorCrisis` 按当前语言检查。不另建危机词表。
- 调用方仍可通过 `readClarityMoments` 覆盖默认读取。
- Quiet Wisdom Cards 的 `readQuietWisdomCards` 保持可注入钩子；不导入尚未合入的 `quietWisdomCollectionStore.js`。
- 新增定向单测 `growthPortfolioClarityMoments.test.js`。

## 边界
不改 `GrowthJourneyDetailUI.js`，不在 Where you are 增加入口。不改 `desktop/*`、Confide 文件、`localStateKeys*`、冻结主语言 JSON 或 `localeSliceModules.js`。作品集默认保持私密。
