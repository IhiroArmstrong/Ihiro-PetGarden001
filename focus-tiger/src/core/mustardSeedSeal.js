/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Memorial Seal · 《芥子须弥》(Mustard Seed · Mount Sumeru)
 *
 * Product originality mark (乐五斋 verse cases): unlock once when unified
 * practice score crosses the threshold; each unrevealed case first appears
 * after a timed completion ceremony; thereafter re-openable from Idle ⋯ /
 * drawer (Quiet Line–like card), cycling revealed cases.
 *
 * Verse catalog is read from `memorialSealDirectory.js` (mustard-seed scene).
 *
 * score = practiceDayCount + floor(lifetimeMinutes / 60) — same as practice badges.
 */

import { PRACTICE_SCORE_21_THRESHOLD } from './MILESTONE_CATALOG.js';
import { computePracticeScore } from './practiceBadgeAward.js';
import {
  practiceAggregateBadgeSummary,
  resolvePracticeAggregateFromStorage
} from './practiceAggregate.js';
import {
  MEMORIAL_SEAL_BADGE_PUBLIC_DIR,
  MEMORIAL_SEAL_DEFAULT_BADGE_FILE,
  MEMORIAL_SEAL_DIRECTORY,
  MEMORIAL_SEAL_ENTRY_HERO,
  MEMORIAL_SEAL_ENTRY_GOOD_SEASON_ON_EARTH,
  MEMORIAL_SEAL_ENTRY_HUNDRED_FOOT_POLE,
  MEMORIAL_SEAL_ENTRY_MUSTARD_SEED_SUMERU,
  MEMORIAL_SEAL_ENTRY_NO_TRACE,
  MEMORIAL_SEAL_SCENE_MUSTARD_SEED,
  getMemorialSealEntry,
  listMemorialSealEntriesForScene,
  memorialSealEntryToVerseCase,
  nextUnrevealedMemorialSealEntry
} from './memorialSealDirectory.js';

export const MUSTARD_SEED_SEAL_STORAGE_KEY = 'focus-tiger.mustard-seed-seal.v1';

/** Re-export catalog SSOT (`practice-score-21`); directory entries use the same value. */
export const MUSTARD_SEED_SEAL_SCORE_THRESHOLD = PRACTICE_SCORE_21_THRESHOLD;

/** Dedicated seal badge dir (not tip / Sanctuary catalogs). */
export const MUSTARD_SEED_SEAL_BADGE_PUBLIC_DIR = MEMORIAL_SEAL_BADGE_PUBLIC_DIR;

/**
 * Companion medallion for the memorial seal card.
 * Ingested 2026-08-12 from root「芥子须弥纪念印所用的金章-…」→ kebab-case.
 */
export const MUSTARD_SEED_SEAL_BADGE_FILE = MEMORIAL_SEAL_DEFAULT_BADGE_FILE;

export const MUSTARD_SEED_SEAL_CASE_SUMERU = MEMORIAL_SEAL_ENTRY_MUSTARD_SEED_SUMERU;
export const MUSTARD_SEED_SEAL_CASE_HERO = MEMORIAL_SEAL_ENTRY_HERO;
export const MUSTARD_SEED_SEAL_CASE_NO_TRACE = MEMORIAL_SEAL_ENTRY_NO_TRACE;
export const MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE =
  MEMORIAL_SEAL_ENTRY_HUNDRED_FOOT_POLE;
export const MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH =
  MEMORIAL_SEAL_ENTRY_GOOD_SEASON_ON_EARTH;

/** Body class toggled while the memorial seal card is open (scene chrome). */
export const MUSTARD_SEED_SEAL_BODY_CLASS = 'ft-mustard-seed-seal-open';

/**
 * @param {string} locale
 * @returns {boolean}
 */
export function mustardSeedSealZhIsPrimaryLocale(locale) {
  return locale === 'zh';
}

/**
 * @param {string} locale
 * @returns {boolean}
 */
export function mustardSeedSealJaIsPrimaryLocale(locale) {
  return locale === 'ja';
}

/**
 * @param {{ poemZh: readonly string[], poemJa?: readonly string[], poemEn: readonly string[] }} verse
 * @param {string} locale
 * @returns {{ primary: readonly string[], secondary: readonly string[] }}
 */
function mustardSeedPoemLinesEqual(a, b) {
  return a.join('\n') === b.join('\n');
}

export function resolveMustardSeedPoemPresentation(verse, locale) {
  if (mustardSeedSealZhIsPrimaryLocale(locale)) {
    return { primary: verse.poemZh, secondary: verse.poemEn };
  }
  if (mustardSeedSealJaIsPrimaryLocale(locale)) {
    const hasJa = Boolean(verse.poemJa?.length);
    const primary = hasJa ? verse.poemJa : verse.poemEn;
    let secondary = hasJa ? verse.poemEn : [];
    if (mustardSeedPoemLinesEqual(primary, secondary)) {
      secondary = [];
    }
    return { primary, secondary };
  }
  return { primary: verse.poemEn, secondary: verse.poemZh };
}

const sumeruEntry = getMemorialSealEntry(MUSTARD_SEED_SEAL_CASE_SUMERU);
const heroEntry = getMemorialSealEntry(MUSTARD_SEED_SEAL_CASE_HERO);
const noTraceEntry = getMemorialSealEntry(MUSTARD_SEED_SEAL_CASE_NO_TRACE);
const hundredFootPoleEntry = getMemorialSealEntry(
  MUSTARD_SEED_SEAL_CASE_HUNDRED_FOOT_POLE
);
const goodSeasonOnEarthEntry = getMemorialSealEntry(
  MUSTARD_SEED_SEAL_CASE_GOOD_SEASON_ON_EARTH
);

export const MUSTARD_SEED_SEAL_POEM_ZH = sumeruEntry?.poemZh ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_POEM_EN = sumeruEntry?.poemEn ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_ATTRIBUTION_ZH =
  sumeruEntry?.attributionZh ?? '樂五齋詩稿';
export const MUSTARD_SEED_SEAL_ATTRIBUTION_EN =
  sumeruEntry?.attributionEn ?? 'Verses of Le Wu Zhai';

export const MUSTARD_SEED_SEAL_HERO_POEM_ZH = heroEntry?.poemZh ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_HERO_POEM_EN = heroEntry?.poemEn ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_HERO_ATTRIBUTION_ZH =
  heroEntry?.attributionZh ?? '樂五齋七言歌行';
export const MUSTARD_SEED_SEAL_HERO_ATTRIBUTION_EN =
  heroEntry?.attributionEn ?? 'Song Verse of Le Wu Zhai';

export const MUSTARD_SEED_SEAL_NO_TRACE_POEM_ZH =
  noTraceEntry?.poemZh ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_NO_TRACE_POEM_EN =
  noTraceEntry?.poemEn ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_NO_TRACE_ATTRIBUTION_ZH =
  noTraceEntry?.attributionZh ?? '樂五齋詩稿';
export const MUSTARD_SEED_SEAL_NO_TRACE_ATTRIBUTION_EN =
  noTraceEntry?.attributionEn ?? 'Verses of Le Wu Zhai · 0902';

export const MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_POEM_ZH =
  hundredFootPoleEntry?.poemZh ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_POEM_EN =
  hundredFootPoleEntry?.poemEn ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_ATTRIBUTION_ZH =
  hundredFootPoleEntry?.attributionZh ?? '長沙景岑禪師';
export const MUSTARD_SEED_SEAL_HUNDRED_FOOT_POLE_ATTRIBUTION_EN =
  hundredFootPoleEntry?.attributionEn ??
  'Chan Master Jingcen of Changsha · Song China';

export const MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_POEM_ZH =
  goodSeasonOnEarthEntry?.poemZh ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_POEM_EN =
  goodSeasonOnEarthEntry?.poemEn ?? Object.freeze([]);
export const MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_ATTRIBUTION_ZH =
  goodSeasonOnEarthEntry?.attributionZh ?? '無門慧開禪師';
export const MUSTARD_SEED_SEAL_GOOD_SEASON_ON_EARTH_ATTRIBUTION_EN =
  goodSeasonOnEarthEntry?.attributionEn ??
  'Chan Master Wumen Huikai · Song China';

/** Enabled mustard-seed scene entries in directory order. */
const MUSTARD_SEED_SCENE_ENTRIES = listMemorialSealEntriesForScene(
  MEMORIAL_SEAL_SCENE_MUSTARD_SEED
);

/**
 * Ordered verse cases for this memorial scene (same card, same score gate).
 * @type {ReadonlyArray<{
 *   id: string,
 *   poemZh: ReadonlyArray<string>,
 *   poemEn: ReadonlyArray<string>,
 *   attributionZh: string,
 *   attributionEn: string
 * }>}
 */
export const MUSTARD_SEED_SEAL_CASES = Object.freeze(
  MUSTARD_SEED_SCENE_ENTRIES.map((entry) =>
    Object.freeze(memorialSealEntryToVerseCase(entry))
  )
);

/**
 * @returns {{
 *   revealed: boolean,
 *   revealedAt: string | null,
 *   scoreAtReveal: number | null,
 *   revealedCaseIds: string[],
 *   lastShownCaseId: string | null
 * }}
 */
function emptySealState() {
  return {
    revealed: false,
    revealedAt: null,
    scoreAtReveal: null,
    revealedCaseIds: [],
    lastShownCaseId: null
  };
}

/**
 * @param {string | null | undefined} id
 * @returns {(typeof MUSTARD_SEED_SEAL_CASES)[number] | null}
 */
export function getMustardSeedSealCase(id) {
  if (typeof id !== 'string' || !id) return null;
  return MUSTARD_SEED_SEAL_CASES.find((entry) => entry.id === id) ?? null;
}

/**
 * Legacy `{ revealed: true }` without `revealedCaseIds` = case 1 already shown.
 * @param {{ revealed?: boolean, revealedCaseIds?: unknown }} [state]
 * @returns {string[]}
 */
export function listRevealedMustardSeedCaseIds(state) {
  const raw = Array.isArray(state?.revealedCaseIds)
    ? [
        ...new Set(
          state.revealedCaseIds.filter((id) => getMustardSeedSealCase(id))
        )
      ]
    : [];
  if (raw.length > 0) return raw;
  if (state?.revealed === true) return [MUSTARD_SEED_SEAL_CASE_SUMERU];
  return [];
}

/**
 * @param {{ revealed?: boolean, revealedCaseIds?: unknown }} [state]
 * @returns {(typeof MUSTARD_SEED_SEAL_CASES)[number] | null}
 */
export function nextUnrevealedMustardSeedCase(state) {
  const revealed = new Set(listRevealedMustardSeedCaseIds(state));
  return MUSTARD_SEED_SEAL_CASES.find((entry) => !revealed.has(entry.id)) ?? null;
}

/**
 * Next revealed case after `lastShownCaseId` (wrap). One revealed case stays put.
 * @param {{
 *   revealed?: boolean,
 *   revealedCaseIds?: unknown,
 *   lastShownCaseId?: string | null
 * }} [state]
 * @returns {(typeof MUSTARD_SEED_SEAL_CASES)[number]}
 */
export function pickMustardSeedSealMenuCase(state) {
  const revealedIds = listRevealedMustardSeedCaseIds(state);
  if (revealedIds.length === 0) {
    return MUSTARD_SEED_SEAL_CASES[0];
  }
  const last = state?.lastShownCaseId;
  const idx = revealedIds.indexOf(last);
  const nextId =
    idx >= 0
      ? revealedIds[(idx + 1) % revealedIds.length]
      : revealedIds[0];
  return getMustardSeedSealCase(nextId) ?? MUSTARD_SEED_SEAL_CASES[0];
}

/**
 * In-card Prev/Next chrome: only when multiple cases are revealed.
 * @param {{ revealed?: boolean, revealedCaseIds?: unknown }} [state]
 * @param {string | null | undefined} currentCaseId
 * @returns {{ showNav: boolean, canPrev: boolean, canNext: boolean }}
 */
export function mustardSeedSealNavMeta(state, currentCaseId) {
  const revealedIds = listRevealedMustardSeedCaseIds(state);
  const showNav = revealedIds.length > 1;
  const idx =
    typeof currentCaseId === 'string'
      ? revealedIds.indexOf(currentCaseId)
      : -1;
  const safeIdx = idx >= 0 ? idx : 0;
  return {
    showNav,
    canPrev: showNav && safeIdx > 0,
    canNext: showNav && safeIdx < revealedIds.length - 1
  };
}

/**
 * Step within revealed cases only; stops at boundaries (no wrap).
 * @param {{ revealed?: boolean, revealedCaseIds?: unknown }} [state]
 * @param {'prev' | 'next'} direction
 * @param {string} currentCaseId
 * @returns {(typeof MUSTARD_SEED_SEAL_CASES)[number] | null}
 */
export function navigateMustardSeedSealCase(state, direction, currentCaseId) {
  const revealedIds = listRevealedMustardSeedCaseIds(state);
  if (revealedIds.length <= 1) return null;
  const idx = revealedIds.indexOf(currentCaseId);
  if (idx < 0) return null;
  if (direction === 'prev') {
    if (idx <= 0) return null;
    return getMustardSeedSealCase(revealedIds[idx - 1]);
  }
  if (direction === 'next') {
    if (idx >= revealedIds.length - 1) return null;
    return getMustardSeedSealCase(revealedIds[idx + 1]);
  }
  return null;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {ReturnType<typeof emptySealState>} state
 */
/**
 * Seal state whose last persist failed (quota / private mode / silent no-op),
 * keyed by storage object. `cleared: true` means a clear failed and the old
 * stored state must not resurface. Reads use it until storage catches up.
 * @type {WeakMap<object, { cleared: boolean, state: ReturnType<typeof emptySealState> | null, rawAtWrite: string | null }>}
 */
const unsavedMustardSeedSeal = new WeakMap();

/** @param {unknown} storage */
function isKeyableMustardSeedStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/** @param {Storage} storage */
function rawMustardSeedSeal(storage) {
  try {
    return storage.getItem(MUSTARD_SEED_SEAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistSealState(storage, state) {
  if (!storage) return;
  const keyable = isKeyableMustardSeedStorage(storage);
  const rawBefore = keyable ? rawMustardSeedSeal(storage) : null;
  const serialized = JSON.stringify(state);
  let persisted = false;
  try {
    storage.setItem(MUSTARD_SEED_SEAL_STORAGE_KEY, serialized);
    persisted = rawMustardSeedSeal(storage) === serialized;
  } catch {
    // quota / private mode
  }
  if (!keyable) return;
  if (persisted) {
    unsavedMustardSeedSeal.delete(storage);
    return;
  }
  const prevUnsaved = unsavedMustardSeedSeal.get(storage);
  unsavedMustardSeedSeal.set(storage, {
    cleared: false,
    state: { ...state, revealedCaseIds: [...state.revealedCaseIds] },
    rawAtWrite: prevUnsaved ? prevUnsaved.rawAtWrite : rawBefore
  });
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {ReturnType<typeof emptySealState>}
 */
/**
 * @param {Storage} storage
 * @returns {ReturnType<typeof emptySealState>}
 */
function readStoredMustardSeedSealState(storage) {
  try {
    const raw = storage.getItem(MUSTARD_SEED_SEAL_STORAGE_KEY);
    if (!raw) return emptySealState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptySealState();
    const revealed = parsed.revealed === true;
    const revealedAt =
      typeof parsed.revealedAt === 'string' ? parsed.revealedAt : null;
    const scoreAtReveal =
      typeof parsed.scoreAtReveal === 'number' &&
      Number.isFinite(parsed.scoreAtReveal)
        ? parsed.scoreAtReveal
        : null;
    const lastShownCaseId = getMustardSeedSealCase(parsed.lastShownCaseId)
      ? parsed.lastShownCaseId
      : null;
    const revealedCaseIds = listRevealedMustardSeedCaseIds({
      revealed,
      revealedCaseIds: parsed.revealedCaseIds
    });
    return {
      revealed,
      revealedAt,
      scoreAtReveal,
      revealedCaseIds,
      lastShownCaseId
    };
  } catch {
    return emptySealState();
  }
}

export function readMustardSeedSealState(storage) {
  if (!storage) return emptySealState();
  const stored = readStoredMustardSeedSealState(storage);
  if (!isKeyableMustardSeedStorage(storage)) return stored;
  const unsaved = unsavedMustardSeedSeal.get(storage);
  if (!unsaved) return stored;
  const raw = rawMustardSeedSeal(storage);
  if (unsaved.cleared) {
    if (!raw) {
      unsavedMustardSeedSeal.delete(storage);
      return stored;
    }
    if (raw !== unsaved.rawAtWrite) {
      // Storage was rewritten by someone else (e.g. backup restore).
      unsavedMustardSeedSeal.delete(storage);
      return stored;
    }
    return emptySealState();
  }
  const pending = unsaved.state;
  const covered =
    pending.revealedCaseIds.every((id) => stored.revealedCaseIds.includes(id)) &&
    (!pending.revealed || stored.revealed) &&
    (pending.lastShownCaseId == null ||
      stored.lastShownCaseId === pending.lastShownCaseId);
  if (covered || raw !== unsaved.rawAtWrite) {
    unsavedMustardSeedSeal.delete(storage);
    return stored;
  }
  return {
    ...pending,
    revealed: pending.revealed || stored.revealed,
    revealedAt: pending.revealedAt ?? stored.revealedAt,
    scoreAtReveal: pending.scoreAtReveal ?? stored.scoreAtReveal,
    revealedCaseIds: [
      ...new Set([...stored.revealedCaseIds, ...pending.revealedCaseIds])
    ]
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{
 *   scoreAtReveal?: number,
 *   caseId?: string,
 *   now?: () => Date
 * }} [opts]
 * @returns {ReturnType<typeof emptySealState>}
 */
export function markMustardSeedSealRevealed(storage, opts = {}) {
  opts = opts && typeof opts === 'object' ? opts : {};
  let now;
  try {
    now = typeof opts.now === 'function' ? opts.now() : new Date();
  } catch {
    now = new Date();
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    now = new Date();
  }
  const prev = readMustardSeedSealState(storage);
  const nextPending = nextUnrevealedMustardSeedCase(prev);
  const caseId =
    getMustardSeedSealCase(opts.caseId)?.id ??
    nextPending?.id ??
    MUSTARD_SEED_SEAL_CASE_SUMERU;
  const revealedCaseIds = [
    ...new Set([...listRevealedMustardSeedCaseIds(prev), caseId])
  ];
  const state = {
    revealed: true,
    revealedAt: prev.revealedAt ?? now.toISOString(),
    scoreAtReveal:
      prev.scoreAtReveal ??
      (typeof opts.scoreAtReveal === 'number' &&
      Number.isFinite(opts.scoreAtReveal)
        ? opts.scoreAtReveal
        : null),
    revealedCaseIds,
    lastShownCaseId: caseId
  };
  persistSealState(storage, state);
  return state;
}

/**
 * Menu re-read: remember which verse was shown without claiming a new case.
 * @param {Storage | null | undefined} storage
 * @param {string} caseId
 * @returns {ReturnType<typeof emptySealState>}
 */
export function rememberMustardSeedSealLastShown(storage, caseId) {
  const prev = readMustardSeedSealState(storage);
  if (!getMustardSeedSealCase(caseId)) return prev;
  const state = { ...prev, lastShownCaseId: caseId };
  persistSealState(storage, state);
  return state;
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearMustardSeedSealState(storage) {
  const keyable = isKeyableMustardSeedStorage(storage);
  const rawBefore = keyable ? rawMustardSeedSeal(storage) : null;
  try {
    storage?.removeItem(MUSTARD_SEED_SEAL_STORAGE_KEY);
  } catch {
    // ignore quota
  }
  if (!keyable) return;
  if (!rawMustardSeedSeal(storage)) {
    unsavedMustardSeedSeal.delete(storage);
  } else {
    unsavedMustardSeedSeal.set(storage, {
      cleared: true,
      state: null,
      rawAtWrite: rawBefore
    });
  }
}

/**
 * @param {{ practiceDayCount?: number, lifetimeMinutes?: number }} summary
 * @param {number} [threshold]
 * @returns {boolean}
 */
export function isMustardSeedSealScoreMet(
  summary,
  threshold = MUSTARD_SEED_SEAL_SCORE_THRESHOLD
) {
  return computePracticeScore(summary) >= threshold;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ threshold?: number }} [opts]
 * @returns {{
 *   score: number,
 *   summary: { practiceDayCount: number, lifetimeMinutes: number },
 *   unlocked: boolean,
 *   revealed: boolean,
 *   revealedCaseIds: string[],
 *   lastShownCaseId: string | null,
 *   nextCase: (typeof MUSTARD_SEED_SEAL_CASES)[number] | null,
 *   menuCase: (typeof MUSTARD_SEED_SEAL_CASES)[number],
 *   shouldAutoReveal: boolean
 * }}
 */
export function resolveMustardSeedSeal(storage, opts = {}) {
  const threshold = opts.threshold ?? MUSTARD_SEED_SEAL_SCORE_THRESHOLD;
  const aggregate = resolvePracticeAggregateFromStorage(storage);
  const summary = practiceAggregateBadgeSummary(aggregate);
  const score = aggregate.score;
  const unlocked = score >= threshold;
  const state = readMustardSeedSealState(storage);
  const revealed = new Set(listRevealedMustardSeedCaseIds(state));
  const pendingEntry = nextUnrevealedMemorialSealEntry(
    MUSTARD_SEED_SCENE_ENTRIES,
    revealed,
    score
  );
  const nextCase = pendingEntry
    ? memorialSealEntryToVerseCase(pendingEntry)
    : null;
  return {
    score,
    summary,
    unlocked,
    revealed: state.revealed,
    revealedCaseIds: state.revealedCaseIds,
    lastShownCaseId: state.lastShownCaseId,
    nextCase,
    menuCase: pickMustardSeedSealMenuCase(state),
    shouldAutoReveal: unlocked && nextCase != null
  };
}

/**
 * @param {string} [file]
 * @returns {string}
 */
export function mustardSeedSealBadgeSrc(
  file = MUSTARD_SEED_SEAL_BADGE_FILE
) {
  return `${MUSTARD_SEED_SEAL_BADGE_PUBLIC_DIR}/${file}`;
}

/**
 * Pure gate for post-completion auto offer after any baseline practice ceremony
 * (timed Sit, Honesty check-in, Breath micro-ritual).
 * Prefer `hasUnrevealedCase` (second verse still pending after case 1).
 * If omitted, falls back to legacy `revealed !== true`.
 * @param {{
 *   completed?: boolean,
 *   unlocked?: boolean,
 *   revealed?: boolean,
 *   hasUnrevealedCase?: boolean
 * }} opts
 * @returns {boolean}
 */
export function shouldOfferMustardSeedSealAfterCeremony(opts = {}) {
  const pending =
    typeof opts.hasUnrevealedCase === 'boolean'
      ? opts.hasUnrevealedCase
      : opts.revealed !== true;
  return (
    opts.completed === true &&
    opts.unlocked === true &&
    pending === true
  );
}