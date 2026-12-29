/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T147-K1a — Personal Growth Portfolio core entry (read-only, local only). */
export {
  GROWTH_PORTFOLIO_RANGES,
  GROWTH_PORTFOLIO_DEFAULT_RANGE,
  isGrowthPortfolioRange,
  normalizeGrowthPortfolioRange,
  resolveGrowthPortfolioNow,
  resolveGrowthPortfolioRange,
  isWithinGrowthPortfolioRange,
  parseGrowthPortfolioTime
} from './growthPortfolioTimeRange.js';
export {
  GROWTH_PORTFOLIO_SOURCES,
  createGrowthPortfolioReaders,
  normalizeGrowthPortfolioHookRows,
  readGrowthPortfolioInnerCapabilities,
  readGrowthPortfolioQuietReflections,
  readGrowthPortfolioInnerMirror,
  readGrowthPortfolioGrowthJournal,
  readGrowthPortfolioCustomRituals,
  readGrowthPortfolioPracticeSessions,
  readGrowthPortfolioQuietWisdomCards
} from './growthPortfolioReaders.js';
export {
  aggregateGrowthPortfolio,
  collectGrowthPortfolioTexts,
  isGrowthPortfolioCrisisEntry,
  createPortfolioSelection,
  togglePortfolioItem,
  selectAllPortfolioItems,
  clearPortfolioSelection,
  prunePortfolioSelection,
  getSelectedPortfolioItems
} from './growthPortfolioAggregate.js';
