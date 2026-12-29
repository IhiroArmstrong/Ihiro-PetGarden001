/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K1a — Personal Growth Portfolio local read-only aggregation engine.
 *
 * "Make Your Users Famous": a calm record of the user's own practice and
 * reflections. No scores, no rankings, no leaderboards, no streak flaunting.
 * 100% private by default: selection starts empty and lives only in memory.
 * Crisis entries are excluded fail-closed via isInnerMirrorCrisis.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  isWithinGrowthPortfolioRange,
  normalizeGrowthPortfolioRange,
  resolveGrowthPortfolioNow,
  resolveGrowthPortfolioRange
} from './growthPortfolioTimeRange.js';
import { createGrowthPortfolioReaders, GROWTH_PORTFOLIO_SOURCES } from './growthPortfolioReaders.js';

export { GROWTH_PORTFOLIO_RANGES, GROWTH_PORTFOLIO_DEFAULT_RANGE } from './growthPortfolioTimeRange.js';
export { GROWTH_PORTFOLIO_SOURCES } from './growthPortfolioReaders.js';

const TEXT_FIELDS = ['title', 'body', 'summary', 'note', 'quote', 'text', 'replacement'];

/**
 * Collect every text-bearing field of an entry (including arrays of tags).
 * @param {any} item
 * @returns {string[]}
 */
export function collectGrowthPortfolioTexts(item) {
  if (!item || typeof item !== 'object') return [];
  const out = [];
  const push = (v) => {
    if (typeof v === 'string' && v.trim()) out.push(v);
    else if (Array.isArray(v)) v.forEach(push);
  };
  for (const field of TEXT_FIELDS) push(item[field]);
  push(item.texts);
  push(item.tags);
  return out;
}

/**
 * Fail-closed crisis check. Returns true (exclude) when the entry is flagged,
 * when any text is a crisis, or when the checker throws / is not callable.
 * @param {any} item
 * @param {{ isCrisis?: typeof isInnerMirrorCrisis, locale?: string }} [opts]
 */
export function isGrowthPortfolioCrisisEntry(item, opts = {}) {
  if (!item || typeof item !== 'object') return true;
  if (item.crisis === true || item.isCrisis === true || item.safety === true) return true;
  const checker = opts.isCrisis === undefined ? isInnerMirrorCrisis : opts.isCrisis;
  if (typeof checker !== 'function') return true;
  try {
    for (const text of collectGrowthPortfolioTexts(item)) {
      const verdict = checker({ text, locale: opts.locale || 'en' });
      if (verdict) return true;
    }
  } catch {
    return true;
  }
  return false;
}

/**
 * Aggregate the portfolio for one time range. Pure read-only.
 *
 * @param {{
 *   range?: string,
 *   now?: Date | number | string,
 *   storage?: unknown,
 *   locale?: string,
 *   readers?: Record<string, Function>,
 *   readClarityMoments?: Function,
 *   readQuietWisdomCards?: Function,
 *   quietWisdomStore?: any,
 *   isCrisis?: typeof isInnerMirrorCrisis
 * }} [opts]
 */
export function aggregateGrowthPortfolio(opts = {}) {
  const now = resolveGrowthPortfolioNow(opts.now);
  const range = normalizeGrowthPortfolioRange(opts.range);
  const bounds = resolveGrowthPortfolioRange(range, now);
  const readers =
    opts.readers && typeof opts.readers === 'object'
      ? opts.readers
      : createGrowthPortfolioReaders({
          readClarityMoments: opts.readClarityMoments,
          readQuietWisdomCards: opts.readQuietWisdomCards,
          quietWisdomStore: opts.quietWisdomStore,
          locale: opts.locale
        });

  const collected = [];
  const seen = new Set();
  let excludedCrisis = 0;
  for (const [source, reader] of Object.entries(readers)) {
    if (typeof reader !== 'function') continue;
    let rows = [];
    try {
      const result = reader(opts.storage, { now, range });
      rows = Array.isArray(result) ? result : [];
    } catch {
      rows = [];
    }
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const id = typeof row.id === 'string' && row.id ? row.id : '';
      if (!id || seen.has(id)) continue;
      const atMs = typeof row.atMs === 'number' ? row.atMs : Date.parse(row.at);
      if (!isWithinGrowthPortfolioRange(atMs, bounds)) continue;
      seen.add(id);
      if (isGrowthPortfolioCrisisEntry(row, { isCrisis: opts.isCrisis, locale: opts.locale })) {
        excludedCrisis += 1;
        continue;
      }
      collected.push({
        id,
        source: typeof row.source === 'string' && row.source ? row.source : source,
        at: typeof row.at === 'string' && row.at ? row.at : new Date(atMs).toISOString(),
        atMs,
        title: typeof row['title'] === 'string' ? row.title : '',
        body: typeof row.body === 'string' ? row.body : '',
        meta: row.meta && typeof row.meta === 'object' ? { ...row.meta } : {}
      });
    }
  }

  collected.sort((a, b) => b.atMs - a.atMs || a.id.localeCompare(b.id));

  const groups = [];
  for (const source of GROWTH_PORTFOLIO_SOURCES) {
    const items = collected.filter((item) => item.source === source);
    if (items.length) groups.push({ source, items });
  }
  for (const item of collected) {
    if (!GROWTH_PORTFOLIO_SOURCES.includes(item.source) && !groups.some((g) => g.source === item.source)) {
      groups.push({ source: item.source, items: collected.filter((i) => i.source === item.source) });
    }
  }

  return {
    range,
    bounds,
    generatedAt: now.toISOString(),
    items: collected,
    groups,
    excludedCrisis,
    privateByDefault: true
  };
}

/* ------------------------------------------------------------------ */
/* Per-item selection (in memory only; nothing selected by default).    */
/* ------------------------------------------------------------------ */

function idsOf(items) {
  return (Array.isArray(items) ? items : [])
    .map((item) => (typeof item === 'string' ? item : item && typeof item.id === 'string' ? item.id : ''))
    .filter(Boolean);
}

/**
 * @param {Array<string | { id: string }>} [preselected] omitted → nothing selected
 * @returns {ReadonlySet<string>}
 */
export function createPortfolioSelection(preselected) {
  return Object.freeze(new Set(idsOf(preselected)));
}

/** @returns {ReadonlySet<string>} */
export function togglePortfolioItem(selection, id) {
  const next = new Set(selection instanceof Set ? selection : []);
  const key = typeof id === 'string' ? id : '';
  if (!key) return Object.freeze(next);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return Object.freeze(next);
}

/** Select every item currently in the (already crisis-filtered) portfolio. */
export function selectAllPortfolioItems(portfolio) {
  return Object.freeze(new Set(idsOf(portfolio?.items)));
}

export function clearPortfolioSelection() {
  return Object.freeze(new Set());
}

/**
 * Keep only ids that still exist in the portfolio (e.g. after switching range).
 */
export function prunePortfolioSelection(portfolio, selection) {
  const present = new Set(idsOf(portfolio?.items));
  return Object.freeze(new Set([...(selection instanceof Set ? selection : [])].filter((id) => present.has(id))));
}

/**
 * Selected items, in portfolio order. Crisis entries can never be returned.
 */
export function getSelectedPortfolioItems(portfolio, selection) {
  const set = selection instanceof Set ? selection : new Set();
  return (Array.isArray(portfolio?.items) ? portfolio.items : []).filter(
    (item) => item && set.has(item.id) && item.crisis !== true
  );
}
