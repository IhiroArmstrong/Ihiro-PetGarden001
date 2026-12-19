/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Contemplative Archive standalone memorial seals (CA-01 … CA-12).
 * Mustard Seed · Sumeru multi-case scene stays in `mustardSeedSeal.js`.
 */

import {
  practiceAggregateBadgeSummary,
  resolvePracticeAggregateFromStorage
} from './practiceAggregate.js';
import {
  CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX,
  getMemorialSealEntry,
  isContemplativeArchiveSealEntry,
  listEnabledContemplativeArchiveSealEntries,
  nextUnrevealedMemorialSealEntry
} from './memorialSealDirectory.js';

export const CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY =
  'focus-tiger.contemplative-archive-seals.v1';

/**
 * @returns {{ revealedEntryIds: string[] }}
 */
function emptyArchiveSealState() {
  return { revealedEntryIds: [] };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{ revealedEntryIds: string[] }}
 */
/**
 * Revealed-seal ids whose last persist failed (quota / private mode / silent no-op),
 * keyed by storage object. Reads merge them with storage until storage holds them.
 * @type {WeakMap<object, string[]>}
 */
const unsavedArchiveSealRevealed = new WeakMap();

/** @param {unknown} storage */
function isKeyableArchiveSealStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage} storage
 * @returns {{ revealedEntryIds: string[] }}
 */
function readStoredArchiveSealState(storage) {
  const raw = storage.getItem(CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY);
  if (!raw) return emptyArchiveSealState();
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') return emptyArchiveSealState();
  const revealedEntryIds = Array.isArray(parsed.revealedEntryIds)
    ? parsed.revealedEntryIds.filter((id) => {
        const entry = getMemorialSealEntry(id);
        return entry && isContemplativeArchiveSealEntry(entry);
      })
    : [];
  return { revealedEntryIds };
}

export function readContemplativeArchiveSealState(storage) {
  if (!storage) return emptyArchiveSealState();
  const keyable = isKeyableArchiveSealStorage(storage);
  const unsaved = keyable ? unsavedArchiveSealRevealed.get(storage) : undefined;
  let stored;
  try {
    stored = readStoredArchiveSealState(storage);
  } catch {
    return unsaved ? { revealedEntryIds: [...unsaved] } : emptyArchiveSealState();
  }
  if (!unsaved) return stored;
  if (unsaved.every((id) => stored.revealedEntryIds.includes(id))) {
    unsavedArchiveSealRevealed.delete(storage);
    return stored;
  }
  return {
    revealedEntryIds: [...new Set([...stored.revealedEntryIds, ...unsaved])]
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ revealedEntryIds: string[] }} state
 */
function persistArchiveSealState(storage, state) {
  if (!storage) return;
  const keyable = isKeyableArchiveSealStorage(storage);
  let persisted = false;
  try {
    storage.setItem(
      CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY,
      JSON.stringify(state)
    );
    try {
      const back = readStoredArchiveSealState(storage);
      persisted = state.revealedEntryIds.every((id) =>
        back.revealedEntryIds.includes(id)
      );
    } catch {
      persisted = false;
    }
  } catch {
    // quota / private mode
  }
  if (!keyable) return;
  if (persisted) unsavedArchiveSealRevealed.delete(storage);
  else unsavedArchiveSealRevealed.set(storage, [...state.revealedEntryIds]);
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} entryId
 * @returns {{ revealedEntryIds: string[] }}
 */
export function markContemplativeArchiveSealRevealed(storage, entryId) {
  const entry = getMemorialSealEntry(entryId);
  if (!entry || !isContemplativeArchiveSealEntry(entry)) {
    return readContemplativeArchiveSealState(storage);
  }
  const prev = readContemplativeArchiveSealState(storage);
  const revealedEntryIds = [
    ...new Set([...prev.revealedEntryIds, entry.id])
  ];
  const state = { revealedEntryIds };
  persistArchiveSealState(storage, state);
  return state;
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearContemplativeArchiveSealState(storage) {
  if (isKeyableArchiveSealStorage(storage)) {
    unsavedArchiveSealRevealed.delete(storage);
  }
  try {
    storage?.removeItem(CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * @param {string} entryId
 * @param {number} score
 * @param {{ revealedEntryIds?: string[] }} [state]
 * @returns {boolean}
 */
export function isContemplativeArchiveSealUnlocked(entryId, score, state) {
  const entry = getMemorialSealEntry(entryId);
  if (!entry || !entry.enabled || !isContemplativeArchiveSealEntry(entry)) {
    return false;
  }
  return score >= entry.scoreThreshold;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{
 *   score: number,
 *   summary: { practiceDayCount: number, lifetimeMinutes: number },
 *   nextEntry: import('./memorialSealDirectory.js').MemorialSealEntry | null,
 *   shouldAutoReveal: boolean,
 *   menuEntries: Array<{
 *     id: string,
 *     proxy: string,
 *     labelKey: string,
 *     unlocked: boolean,
 *     revealed: boolean
 *   }>
 * }}
 */
export function resolveContemplativeArchiveSeal(storage) {
  const aggregate = resolvePracticeAggregateFromStorage(storage);
  const summary = practiceAggregateBadgeSummary(aggregate);
  const score = aggregate.score;
  const state = readContemplativeArchiveSealState(storage);
  const revealed = new Set(state.revealedEntryIds);
  const enabledEntries = listEnabledContemplativeArchiveSealEntries();
  const nextEntry = nextUnrevealedMemorialSealEntry(
    enabledEntries,
    revealed,
    score
  );
  const menuEntries = enabledEntries
    .filter(
      (entry) =>
        revealed.has(entry.id) || score >= entry.scoreThreshold
    )
    .map((entry) => ({
      id: entry.id,
      proxy: `${CONTEMPLATIVE_ARCHIVE_SEAL_PROXY_PREFIX}${entry.id}`,
      labelKey: entry.menuLabelKey || entry.cardTitleKey || entry.id,
      unlocked: score >= entry.scoreThreshold,
      revealed: revealed.has(entry.id)
    }));
  return {
    score,
    summary,
    nextEntry,
    shouldAutoReveal: nextEntry != null,
    menuEntries
  };
}

/**
 * @param {{
 *   completed?: boolean,
 *   shouldAutoReveal?: boolean
 * }} opts
 * @returns {boolean}
 */
export function shouldOfferContemplativeArchiveSealAfterCeremony(opts = {}) {
  return opts.completed === true && opts.shouldAutoReveal === true;
}
