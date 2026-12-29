/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2e — one private Quiet Wisdom collection shared by the card modal,
 * the collection panel and the Growth Portfolio.
 *
 * T153-K2f: the shared collection uses the registered device-local persistent
 * adapter, so saved cards survive a reload. When browser storage is missing,
 * the adapter keeps the collection in memory for this session. Callers may
 * inject their own store.
 */

import { createQuietWisdomCollectionStore } from './quietWisdomCollectionStore.js';
import { createPersistentQuietWisdomCollectionAdapter } from '../quietWisdomCollectionPersistentAdapter.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

/** @type {ReturnType<typeof createQuietWisdomCollectionStore> | null} */
let sessionStore = null;

export function getQuietWisdomSessionStore() {
  if (!sessionStore) {
    sessionStore = createQuietWisdomCollectionStore({
      storage: createPersistentQuietWisdomCollectionAdapter()
    });
  }
  return sessionStore;
}

/**
 * Undefined means the shared session collection. Explicit null disables it.
 * @param {any} [store]
 */
export function resolveQuietWisdomStore(store) {
  return store === undefined ? getQuietWisdomSessionStore() : store;
}

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
/** @param {any} v */
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** @param {any} v @param {string} k */
const own = (v, k) => Object.prototype.hasOwnProperty.call(v, k);

/**
 * Saved rows are written only after explicit confirmation. Exclude any row
 * that is explicitly unconfirmed, a draft, or unpublished.
 * @param {any} row
 */
export function isQuietWisdomUserSaved(row) {
  try {
    if (!isObject(row)) return false;
    if (own(row, 'confirmed') && row.confirmed !== true) return false;
    if (own(row, 'userConfirmed') && row.userConfirmed !== true) return false;
    if (own(row, 'draft') && row.draft !== false) return false;
    if (own(row, 'saved') && row.saved !== true) return false;
    return true;
  } catch {
    return false;
  }
}

/** Fail-closed crisis check for a saved card. @param {any} row @param {string} [locale] */
export function isQuietWisdomCardCrisis(row, locale = 'en') {
  try {
    if (!isObject(row)) return true;
    if (row.crisis === true || row.isCrisis === true || row.safety === true || row.semanticCrisis === true) return true;
    if (own(row, 'semanticCrisis') && typeof row.semanticCrisis !== 'boolean') return true;
    if (own(row, 'route') && typeof row.route !== 'string') return true;
    for (const field of ['id', 'text', 'title', 'body', 'summary', 'note', 'quote', 'replacement']) {
      if (typeof row[field] !== 'string' || !row[field].trim()) continue;
      const verdict = isInnerMirrorCrisis({
        text: row[field],
        locale: locale || 'en',
        ...(typeof row.route === 'string' ? { route: row.route } : {})
      });
      if (verdict !== false) return true;
    }
    for (const field of ['texts', 'tags']) {
      if (!Array.isArray(row[field])) continue;
      for (const value of row[field]) {
        if (typeof value !== 'string' || !value.trim()) continue;
        if (isInnerMirrorCrisis({ text: value, locale: locale || 'en' }) !== false) return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Read-only, whitelisted cards. Missing, corrupt or failing stores yield [].
 * @param {any} [store]
 * @param {string} [locale]
 * @returns {Array<{id: string, text: string, createdAt: string, aspect: '4:5' | '16:10'}>}
 */
export function readQuietWisdomSessionCards(store, locale = 'en') {
  try {
    const source = resolveQuietWisdomStore(store);
    if (!source) return [];
    const raw = typeof source.exportQuietWisdomCollection === 'function'
      ? source.exportQuietWisdomCollection()
      : typeof source.list === 'function'
        ? source.list()
        : null;
    if (!Array.isArray(raw)) return [];
    /** @type {Array<{id: string, text: string, createdAt: string, aspect: '4:5' | '16:10'}>} */
    const cards = [];
    const seen = new Set();
    for (const row of raw) {
      try {
        if (!isQuietWisdomUserSaved(row)) continue;
        if (typeof row.id !== 'string' || !row.id.trim()) continue;
        if (typeof row.text !== 'string' || !row.text.trim()) continue;
        if (row.aspect !== '4:5' && row.aspect !== '16:10') continue;
        if (typeof row.createdAt !== 'string' || !ISO_TIME.test(row.createdAt)) continue;
        const ms = Date.parse(row.createdAt);
        if (!Number.isFinite(ms)) continue;
        const id = row.id.trim();
        if (seen.has(id)) continue;
        if (isQuietWisdomCardCrisis(row, locale)) continue;
        seen.add(id);
        cards.push({
          id,
          text: row.text.trim(),
          createdAt: new Date(ms).toISOString(),
          aspect: row.aspect
        });
      } catch {
        /* Skip an unreadable card. */
      }
    }
    return cards.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

/**
 * Called only after the user clicks "Save to Collection" in the card modal.
 * Stores the confirmed words and aspect, never the canvas or other context.
 * @param {any} store
 * @param {any} snapshot
 */
export function saveQuietWisdomSnapshot(store, snapshot) {
  try {
    const target = resolveQuietWisdomStore(store);
    if (!target || typeof target.save !== 'function' || !isObject(snapshot)) {
      return { ok: false, reason: 'unavailable' };
    }
    return target.save({
      text: snapshot.text,
      aspectRatio: snapshot.aspectRatio,
      confirmed: true
    });
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** @param {any} store @param {string} id */
export function deleteQuietWisdomSessionCard(store, id) {
  try {
    const target = resolveQuietWisdomStore(store);
    if (!target) return { ok: false, reason: 'unavailable' };
    if (typeof target.remove === 'function') return target.remove(id);
    if (typeof target.delete === 'function') return target.delete(id);
    return { ok: false, reason: 'unavailable' };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
