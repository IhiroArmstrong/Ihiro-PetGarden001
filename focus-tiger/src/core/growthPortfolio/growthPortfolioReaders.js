/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K1a — read-only local source readers for the Personal Growth Portfolio.
 *
 * Every reader only calls existing read functions (or reads a storage key
 * directly when the existing store would rewrite legacy data on read).
 * Nothing here writes storage, creates keys, or touches the network.
 * Each reader is wrapped so a missing or corrupt store yields [].
 *
 * Clarity Moments (T146-K1) are read by default from listClarityMoments.
 *
 * Quiet Wisdom Cards (T153-K2c) are read by default from the shared private
 * collection. readQuietWisdomCards remains an optional override.
 */

import { listClarityMoments, isClarityMomentCrisis } from '../clarityMoments/clarityMomentsStore.js';
import { listInnerCapabilityTimeline } from '../innerCapability/innerCapabilityStore.js';
import { getInnerCapability } from '../innerCapability/innerCapabilityCatalog.js';
import { readInnerMirrorState } from '../innerMirror/innerMirrorStore.js';
import { readQuietReflectionState } from '../quietReflection/quietReflectionStore.js';
import { readGrowthJournalState } from '../growthJournal/growthJournalStore.js';
import { readCustomRitualLibrary } from '../customRitual/customRitualStore.js';
import { PRACTICE_DAYS_STORAGE_KEY } from '../PracticeDaysStore.js';
import { parseGrowthPortfolioTime } from './growthPortfolioTimeRange.js';
import {
  isQuietWisdomUserSaved,
  readQuietWisdomSessionCards
} from '../quietWisdomCards/quietWisdomCollectionSession.js';

export const GROWTH_PORTFOLIO_SOURCES = Object.freeze([
  'innerCapability',
  'quietReflection',
  'innerMirror',
  'growthJournal',
  'customRitual',
  'practiceSession',
  'clarityMoment',
  'quietWisdomCard'
]);

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (storage === null) return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function clean(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function isoOf(ms) {
  return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}

/**
 * @param {object} item
 */
function makeItem(item) {
  const atMs = parseGrowthPortfolioTime(item.at);
  if (atMs == null) return null;
  const texts = (item.texts || []).map(clean).filter(Boolean);
  return {
    id: String(item.id),
    source: item.source,
    at: isoOf(atMs),
    atMs,
    title: clean(item.title),
    body: clean(item.body),
    texts,
    crisis: item.crisis === true,
    meta: item.meta && typeof item.meta === 'object' ? item.meta : {}
  };
}

function safeList(fn) {
  try {
    const rows = fn();
    return Array.isArray(rows) ? rows.filter(Boolean) : [];
  } catch {
    return [];
  }
}

/** Confirmed Inner Capability moments only (the store holds nothing else). */
export function readGrowthPortfolioInnerCapabilities(storage) {
  return safeList(() =>
    listInnerCapabilityTimeline(resolveStorage(storage)).map((row) => {
      const name = getInnerCapability(row.capabilityId)?.name || row.capabilityId;
      const earlier = clean(row.earlier?.text);
      const recent = clean(row.recent?.text);
      const own = clean(row.text);
      const body = own || [earlier, recent].filter(Boolean).join(' → ');
      return makeItem({
        id: 'innerCapability:' + row.id,
        source: 'innerCapability',
        at: row.confirmedAt,
        title: name,
        body,
        texts: [name, own, earlier, recent],
        meta: { capabilityId: row.capabilityId, origin: row.origin }
      });
    })
  );
}

/** A Quiet Reflection weekly lines (reflection + note to next week). */
export function readGrowthPortfolioQuietReflections(storage) {
  return safeList(() => {
    const state = readQuietReflectionState(resolveStorage(storage));
    const weeks = state && state.weeks && typeof state.weeks === 'object' ? state.weeks : {};
    return Object.entries(weeks).map(([weekKey, rec]) => {
      if (!rec || typeof rec !== 'object') return null;
      const reflection = clean(rec.reflection);
      const note = clean(rec.noteToNextWeek);
      if (!reflection && !note) return null;
      return makeItem({
        id: 'quietReflection:' + weekKey,
        source: 'quietReflection',
        at: rec.updatedAt,
        title: reflection,
        body: note,
        texts: [reflection, note],
        meta: { weekKey }
      });
    });
  });
}

/** Inner Mirror sentences and change moments. Voided entries are skipped. */
export function readGrowthPortfolioInnerMirror(storage) {
  return safeList(() => {
    const state = readInnerMirrorState(resolveStorage(storage)) || {};
    const out = [];
    for (const row of Array.isArray(state.entries) ? state.entries : []) {
      if (!row || row.themeStatus === 'void') continue;
      const text = clean(row.replacement) || clean(row.text);
      if (!text) continue;
      out.push(
        makeItem({
          id: 'innerMirror:' + row.id,
          source: 'innerMirror',
          at: row.at,
          title: text,
          body: '',
          texts: [text, clean(row.text), clean(row.replacement)],
          crisis: row.crisis === true
        })
      );
    }
    for (const row of Array.isArray(state.changeMoments) ? state.changeMoments : []) {
      if (!row) continue;
      const text = clean(row.text);
      if (!text) continue;
      out.push(
        makeItem({
          id: 'innerMirrorChange:' + row.id,
          source: 'innerMirror',
          at: row.at,
          title: text,
          body: '',
          texts: [text],
          crisis: row.crisis === true
        })
      );
    }
    return out;
  });
}

/** Local growth journal lines (diary, thought drops, confide notes kept locally). */
export function readGrowthPortfolioGrowthJournal(storage) {
  return safeList(() => {
    const state = readGrowthJournalState(resolveStorage(storage)) || {};
    return (Array.isArray(state.entries) ? state.entries : []).map((row, index) => {
      if (!row) return null;
      const text = clean(row.text);
      if (!text) return null;
      return makeItem({
        id: 'growthJournal:' + String(row.at) + ':' + index,
        source: 'growthJournal',
        at: row.at,
        title: text,
        body: '',
        texts: [text],
        crisis: row.crisis === true,
        meta: { journalSource: clean(row.source) }
      });
    });
  });
}

/** Personal custom rituals saved on this device. */
export function readGrowthPortfolioCustomRituals(storage) {
  return safeList(() => {
    const library = readCustomRitualLibrary(resolveStorage(storage)) || {};
    return (Array.isArray(library.rituals) ? library.rituals : []).map((ritual) => {
      if (!ritual || typeof ritual !== 'object') return null;
      const title = clean(ritual.title);
      if (!title) return null;
      const stepTexts = (Array.isArray(ritual.steps) ? ritual.steps : []).flatMap((step) =>
        step && typeof step === 'object'
          ? [step.title, step.label, step.text, step.instruction, step.prompt].map(clean)
          : []
      );
      return makeItem({
        id: 'customRitual:' + String(ritual.id),
        source: 'customRitual',
        at: ritual.createdAt || ritual.updatedAt,
        title,
        body: clean(ritual.description) || clean(ritual.intention),
        texts: [title, ritual.description, ritual.intention, ...stepTexts],
        crisis: ritual.crisis === true,
        meta: { ritualId: String(ritual.id) }
      });
    });
  });
}

/**
 * Notable practice days. Reads the practice-days key directly (read-only):
 * PracticeDaysStore rewrites legacy data on read, which a portfolio must not do.
 * Carries the date and, when known, that day's minutes. No streaks, no scores.
 */
export function readGrowthPortfolioPracticeSessions(storage) {
  return safeList(() => {
    const store = resolveStorage(storage);
    if (!store) return [];
    const raw = store.getItem(PRACTICE_DAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const days = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.days) ? parsed.days : [];
    return days.map((row) => {
      const date = typeof row === 'string' ? row : typeof row?.date === 'string' ? row.date : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const minutesRaw = row && typeof row === 'object' ? Number(row.totalMinutes) : NaN;
      const minutes = Number.isFinite(minutesRaw) && minutesRaw > 0 ? Math.round(minutesRaw) : null;
      return makeItem({
        id: 'practiceSession:' + date,
        source: 'practiceSession',
        at: date,
        title: '',
        body: '',
        texts: [],
        meta: { date, minutes }
      });
    });
  });
}

function excludedClarityMoment(row) {
  try {
    if (!row || typeof row !== 'object') return true;
    if (row.crisis === true || row.isCrisis === true || row.safety === true) return true;
    return isClarityMomentCrisis(row) !== false;
  } catch {
    return true;
  }
}

/** T147-K2b — default read-only Clarity Moments source (the user's own before / after lines). */
export function readGrowthPortfolioClarityMoments(storage) {
  return safeList(() => {
    const store = resolveStorage(storage);
    if (!store) return [];
    const readOnly = { getItem: (key) => store.getItem(key) };
    return listClarityMoments({ storage: readOnly }).map((row) => {
      if (excludedClarityMoment(row)) return null;
      const before = clean(row.beforeText);
      const after = clean(row.afterText);
      const text = [before, after].filter(Boolean).join(' → ');
      if (!text) return null;
      if (isClarityMomentCrisis({ beforeText: text })) return null;
      return makeItem({
        id: 'clarityMoment:' + row.id,
        source: 'clarityMoment',
        at: row.createdAt,
        title: text,
        body: '',
        texts: [before, after],
        meta: { practiceType: row.practiceType }
      });
    });
  });
}

/**
 * T153-K2e — default read-only Quiet Wisdom source.
 * Only confirmed words are copied; private extra fields are never aggregated.
 * @param {any} [store]
 * @param {string} [locale]
 */
export function readGrowthPortfolioQuietWisdomCards(store, locale = 'en') {
  return safeList(() =>
    readQuietWisdomSessionCards(store, locale).map((card) =>
      makeItem({
        id: 'quietWisdomCard:' + card.id,
        source: 'quietWisdomCard',
        at: card.createdAt,
        title: card.text,
        body: '',
        texts: [card.text],
        meta: { cardId: card.id, aspect: card.aspect, private: true }
      })
    )
  );
}

/**
 * Normalize rows returned by an injectable hook (clarity moments,
 * quiet wisdom cards). Accepts loose shapes: { id, at|createdAt|savedAt,
 * title, text|body|summary|note, crisis }.
 * @param {unknown} rows
 * @param {'clarityMoment' | 'quietWisdomCard'} source
 */
export function normalizeGrowthPortfolioHookRows(rows, source) {
  return safeList(() =>
    (Array.isArray(rows) ? rows : []).map((row, index) => {
      if (!row || typeof row !== 'object') return null;
      const text = clean(row.text) || clean(row.body) || clean(row.summary) || clean(row.note);
      const title = clean(row.title);
      if (!text && !title) return null;
      const rawId = row.id != null && row.id !== '' ? String(row.id) : String(row.at || index) + ':' + index;
      return makeItem({
        id: source + ':' + rawId,
        source,
        at: row.at || row.createdAt || row.savedAt || row.updatedAt,
        title: title || text,
        body: title ? text : '',
        texts: [title, text, row.quote, ...(Array.isArray(row.tags) ? row.tags : [])],
        crisis: row.crisis === true || row.isCrisis === true
      });
    })
  );
}

/**
 * Build the default reader set. Hooks are optional functions
 * `(storage) => rows[]` (sync or async not supported: sync only).
 * @param {{ readClarityMoments?: Function, readQuietWisdomCards?: Function, quietWisdomStore?: any, locale?: string }} [hooks]
 */
export function createGrowthPortfolioReaders(hooks = {}) {
  const readers = {
    innerCapability: readGrowthPortfolioInnerCapabilities,
    quietReflection: readGrowthPortfolioQuietReflections,
    innerMirror: readGrowthPortfolioInnerMirror,
    growthJournal: readGrowthPortfolioGrowthJournal,
    customRitual: readGrowthPortfolioCustomRituals,
    practiceSession: readGrowthPortfolioPracticeSessions
  };
  if (typeof hooks.readClarityMoments === 'function') {
    readers.clarityMoment = (storage) =>
      safeList(() => {
        const rows = hooks.readClarityMoments(storage);
        if (!Array.isArray(rows)) return [];
        // Preserve original indexes used for ids of rows without an id.
        return normalizeGrowthPortfolioHookRows(
          rows.map((row) => (excludedClarityMoment(row) ? null : row)),
          'clarityMoment'
        );
      });
  } else {
    readers.clarityMoment = readGrowthPortfolioClarityMoments;
  }
  if (typeof hooks.readQuietWisdomCards === 'function') {
    readers.quietWisdomCard = (storage) =>
      safeList(() => {
        const rows = hooks.readQuietWisdomCards(storage);
        if (!Array.isArray(rows)) return [];
        // Keep original indexes used for ids of legacy rows without an id.
        return normalizeGrowthPortfolioHookRows(
          rows.map((row) => (isQuietWisdomUserSaved(row) ? row : null)),
          'quietWisdomCard'
        );
      });
  } else {
    readers.quietWisdomCard = () =>
      readGrowthPortfolioQuietWisdomCards(hooks.quietWisdomStore, hooks.locale || 'en');
  }
  return readers;
}
