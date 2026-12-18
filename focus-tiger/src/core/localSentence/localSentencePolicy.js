/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 row 2 · diary, Thought Drop, and confide originals.
 * One on-device journal. The local backup file may carry them.
 * Cloud snapshots must not.
 */

import {
  GROWTH_JOURNAL_STORAGE_KEY,
  clearGrowthJournalEntries,
  considerGrowthJournalAfterSend,
  normalizeGrowthJournalState,
  readGrowthJournalState
} from '../growthJournal/growthJournalStore.js';

/** @typedef {'diary' | 'thought-drop' | 'confide'} LocalSentenceSource */

export const LOCAL_SENTENCE_STORAGE_KEY = GROWTH_JOURNAL_STORAGE_KEY;

/** Backup class: on-device file field `localSentences`, never a cloud key. */
export const LOCAL_SENTENCE_BACKUP_CLASS = 'local-only-not-cloud';

/** @type {readonly LocalSentenceSource[]} */
export const LOCAL_SENTENCE_SOURCES = Object.freeze([
  'diary',
  'thought-drop',
  'confide'
]);

/**
 * @param {unknown} source
 * @returns {source is LocalSentenceSource}
 */
export function isLocalSentenceSource(source) {
  return (
    source === 'diary' || source === 'thought-drop' || source === 'confide'
  );
}

/**
 * Default-save one original on this device. Crisis routes skip.
 * @param {{ storage?: unknown, text?: string, route?: string, now?: string | Date, source?: LocalSentenceSource }} opts
 */
export function rememberLocalSentence(opts = {}) {
  if (!isLocalSentenceSource(opts.source)) {
    return { action: 'skip', reason: 'source' };
  }
  return considerGrowthJournalAfterSend(opts);
}

/**
 * @param {unknown} storage
 */
export function readLocalSentenceBackup(storage) {
  return readGrowthJournalState(storage);
}

/**
 * @param {unknown} raw
 */
export function normalizeLocalSentenceBackup(raw) {
  return normalizeGrowthJournalState(raw);
}

/**
 * Replace the on-device journal from a backup file field.
 * @param {unknown} storage
 * @param {unknown} payload
 */
export function writeLocalSentenceBackup(storage, payload) {
  const state = normalizeLocalSentenceBackup(payload);
  const store = storage && typeof storage === 'object' ? storage : null;
  if (!store || typeof store.setItem !== 'function') return state;
  const serialized = JSON.stringify(state);
  let persisted = false;
  try {
    store.setItem(LOCAL_SENTENCE_STORAGE_KEY, serialized);
    // Read back so a silently dropped write counts as a failure too.
    persisted =
      typeof store.getItem !== 'function' ||
      store.getItem(LOCAL_SENTENCE_STORAGE_KEY) === serialized;
  } catch {
    // quota / private mode
    persisted = false;
  }
  if (!persisted) {
    // Throw so the atomic backup import rolls back and reports failure
    // instead of returning ok while the restored sentences were lost.
    throw new Error('local_sentence_backup_write_failed');
  }
  return state;
}

/**
 * @param {unknown} storage
 */
export function clearLocalSentences(storage) {
  return clearGrowthJournalEntries(storage);
}
