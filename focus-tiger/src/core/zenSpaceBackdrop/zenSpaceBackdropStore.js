/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zen Space backdrop selection + custom blob storage.
 * - Selection in localStorage `focus-tiger.zen-space-backdrop.v1`.
 * - Compressed custom image Blob in IndexedDB (graceful when unavailable).
 * - Change subscription so the backdrop layer and the picker stay in sync.
 * All storage access is injectable and never throws.
 */

import {
  ZEN_SPACE_BACKDROP_CUSTOM_MODE,
  ZEN_SPACE_BACKDROP_DB_NAME,
  ZEN_SPACE_BACKDROP_DB_STORE,
  ZEN_SPACE_BACKDROP_DEFAULT_MODE,
  ZEN_SPACE_BACKDROP_ERROR,
  ZEN_SPACE_BACKDROP_RECORD_ID,
  ZEN_SPACE_BACKDROP_STORAGE_KEY,
  getZenSpaceBackdropPreset,
  sanitizeZenSpaceBackdropSelection,
  validateZenSpaceBackdropFile,
  clampYinCustomGroundOffset,
  YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX
} from './zenSpaceBackdropCatalog.js';
import { processZenSpaceBackdropImage } from './zenSpaceBackdropMedia.js';

export const ZEN_SPACE_BACKDROP_CHANGE_EVENT = 'ft:zen-space-backdrop-change';

const DB_VERSION = 1;

/** @type {Set<(detail: any) => void>} */
const listeners = new Set();

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function defaultIndexedDb() {
  try {
    return globalThis.indexedDB ?? null;
  } catch {
    return null;
  }
}

function now() {
  return Date.now();
}

/**
 * @param {unknown} err
 * @returns {boolean}
 */
export function isZenSpaceBackdropQuotaError(err) {
  if (!err || typeof err !== 'object') return false;
  const name = /** @type {any} */ (err).name;
  const code = /** @type {any} */ (err).code;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014
  );
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {{ mode: string, hasCustom: boolean, updatedAt?: number }}
 */
export function readZenSpaceBackdropSelection(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem?.(ZEN_SPACE_BACKDROP_STORAGE_KEY);
    if (raw == null) return { mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, hasCustom: false };
    return sanitizeZenSpaceBackdropSelection(raw);
  } catch {
    return { mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, hasCustom: false };
  }
}

/**
 * T125: raw stored follow-daylight flag, or null when absent / unreadable.
 * @param {Storage | null | undefined} storage
 * @returns {boolean | null}
 */
function readStoredFollowDaylight(storage) {
  try {
    const raw = storage?.getItem?.(ZEN_SPACE_BACKDROP_STORAGE_KEY);
    if (raw == null) return null;
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return typeof value.followDaylight === 'boolean' ? value.followDaylight : null;
  } catch {
    return null;
  }
}

/**
 * T125: whether the backdrop follows the local daylight periods. Default ON;
 * records written before T125 (field absent) also read as ON.
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function readFollowDaylightPreference(storage = defaultStorage()) {
  return readStoredFollowDaylight(storage) !== false;
}

/**
 * Custom-backdrop grounding fine tune stored inside the existing backdrop record
 * (no new localStorage key). Missing / invalid -> 0.
 * @param {Storage | null | undefined} [storage]
 * @returns {number}
 */
export function readCustomGroundOffset(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem?.(ZEN_SPACE_BACKDROP_STORAGE_KEY);
    if (raw == null) return YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX;
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX;
    return clampYinCustomGroundOffset(value.customGroundOffsetY);
  } catch {
    return YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX;
  }
}

/**
 * @param {{ mode: string, hasCustom: boolean }} selection
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
function writeSelection(selection, storage) {
  const record = {
    mode: selection.mode,
    hasCustom: selection.hasCustom === true,
    updatedAt: now()
  };
  // T125: keep the follow-daylight preference stored in the same record.
  const follow =
    typeof selection.followDaylight === 'boolean'
      ? selection.followDaylight
      : readStoredFollowDaylight(storage);
  if (follow !== null) record.followDaylight = follow;
  // Grounding fine tune for custom backdrops lives in the same record and must
  // survive preset switches, uploads and the follow-daylight toggle.
  const ground =
    'customGroundOffsetY' in selection
      ? clampYinCustomGroundOffset(selection.customGroundOffsetY)
      : readCustomGroundOffset(storage);
  if (ground !== YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX) record.customGroundOffsetY = ground;
  try {
    if (!storage?.setItem) return false;
    storage.setItem(ZEN_SPACE_BACKDROP_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {any} detail
 */
function emitChange(detail) {
  for (const fn of [...listeners]) {
    try {
      fn(detail);
    } catch {
      // listener errors never break the store
    }
  }
  try {
    const win = globalThis.window;
    if (win && typeof win.dispatchEvent === 'function' && typeof globalThis.CustomEvent === 'function') {
      win.dispatchEvent(new globalThis.CustomEvent(ZEN_SPACE_BACKDROP_CHANGE_EVENT, { detail }));
    }
  } catch {
    // ignore
  }
}

/**
 * @param {(detail: any) => void} fn
 * @returns {() => void} unsubscribe
 */
export function subscribeZenSpaceBackdropChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * @param {IDBFactory | null | undefined} factory
 * @returns {Promise<IDBDatabase>}
 */
function openDb(factory) {
  return new Promise((resolve, reject) => {
    if (!factory || typeof factory.open !== 'function') {
      reject(Object.assign(new Error('indexeddb_unavailable'), { name: 'InvalidStateError' }));
      return;
    }
    let req;
    try {
      req = factory.open(ZEN_SPACE_BACKDROP_DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ZEN_SPACE_BACKDROP_DB_STORE)) {
        db.createObjectStore(ZEN_SPACE_BACKDROP_DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('indexeddb_open_failed'));
    req.onblocked = () => reject(new Error('indexeddb_blocked'));
  });
}

/**
 * @param {IDBDatabase} db
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest} run
 * @returns {Promise<any>}
 */
function runTx(db, mode, run) {
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(ZEN_SPACE_BACKDROP_DB_STORE, mode);
    } catch (err) {
      reject(err);
      return;
    }
    let result;
    let req;
    try {
      req = run(tx.objectStore(ZEN_SPACE_BACKDROP_DB_STORE));
    } catch (err) {
      reject(err);
      return;
    }
    req.onsuccess = () => {
      result = req.result;
    };
    req.onerror = () => reject(req.error || new Error('indexeddb_request_failed'));
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || req.error || new Error('indexeddb_abort'));
    tx.onerror = () => {
      // onabort follows; keep the error for classification
    };
  });
}

/**
 * @typedef {{ storage?: any, indexedDB?: any }} ZenSpaceBackdropStorageDeps
 */

/**
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ blob: Blob, mime: string, width: number, height: number, updatedAt: number } | null>}
 */
export async function loadCustomBackdrop(deps = {}) {
  const factory = 'indexedDB' in deps ? deps.indexedDB : defaultIndexedDb();
  let db = null;
  try {
    db = await openDb(factory);
    const row = await runTx(db, 'readonly', (store) => store.get(ZEN_SPACE_BACKDROP_RECORD_ID));
    if (!row || !row.blob || typeof row.blob.size !== 'number' || row.blob.size <= 0) return null;
    return {
      blob: row.blob,
      mime: typeof row.mime === 'string' ? row.mime : row.blob.type || '',
      width: Number(row.width) || 0,
      height: Number(row.height) || 0,
      updatedAt: Number(row.updatedAt) || 0
    };
  } catch {
    return null;
  } finally {
    try {
      db?.close?.();
    } catch {
      // ignore
    }
  }
}

/**
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ ok: boolean, errorCode?: string }>}
 */
async function deleteCustomRecord(deps) {
  const factory = 'indexedDB' in deps ? deps.indexedDB : defaultIndexedDb();
  let db = null;
  try {
    db = await openDb(factory);
    await runTx(db, 'readwrite', (store) => store.delete(ZEN_SPACE_BACKDROP_RECORD_ID));
    return { ok: true };
  } catch (err) {
    if (!factory) return { ok: true };
    return {
      ok: false,
      errorCode: isZenSpaceBackdropQuotaError(err)
        ? ZEN_SPACE_BACKDROP_ERROR.STORAGE_FULL
        : ZEN_SPACE_BACKDROP_ERROR.STORAGE_UNAVAILABLE
    };
  } finally {
    try {
      db?.close?.();
    } catch {
      // ignore
    }
  }
}

/**
 * Select one of the 3 presets. Keeps a stored custom image so the user can switch back.
 * @param {string} mode
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {{ ok: boolean, selection: { mode: string, hasCustom: boolean }, errorCode?: string }}
 */
export function selectZenSpaceBackdropPreset(mode, deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const current = readZenSpaceBackdropSelection(storage);
  if (!getZenSpaceBackdropPreset(mode)) {
    return { ok: false, selection: current, errorCode: 'invalid_mode' };
  }
  const next = { mode, hasCustom: current.hasCustom };
  const written = writeSelection(next, storage);
  const selection = readZenSpaceBackdropSelection(storage);
  emitChange({ reason: 'select', selection });
  return written
    ? { ok: true, selection }
    : { ok: false, selection, errorCode: ZEN_SPACE_BACKDROP_ERROR.STORAGE_UNAVAILABLE };
}

/**
 * Switch to the stored custom image (no-op with a controlled error if none).
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ ok: boolean, selection: any, errorCode?: string }>}
 */
export async function selectCustomBackdrop(deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const row = await loadCustomBackdrop(deps);
  if (!row) {
    const current = readZenSpaceBackdropSelection(storage);
    if (current.mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE || current.hasCustom) {
      writeSelection({ mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, hasCustom: false }, storage);
      emitChange({ reason: 'custom-missing', selection: readZenSpaceBackdropSelection(storage) });
    }
    return {
      ok: false,
      selection: readZenSpaceBackdropSelection(storage),
      errorCode: ZEN_SPACE_BACKDROP_ERROR.STORAGE_UNAVAILABLE
    };
  }
  writeSelection({ mode: ZEN_SPACE_BACKDROP_CUSTOM_MODE, hasCustom: true }, storage);
  const selection = readZenSpaceBackdropSelection(storage);
  emitChange({ reason: 'select-custom', selection });
  return { ok: true, selection };
}

/**
 * Validate, compress and store a user image, then select it.
 * On any failure the previous selection and stored image are left untouched.
 * @param {{ type?: string, name?: string, size?: number } | null | undefined} file
 * @param {ZenSpaceBackdropStorageDeps & { processImage?: typeof processZenSpaceBackdropImage, processDeps?: any }} [deps]
 * @returns {Promise<{ ok: boolean, selection: any, errorCode?: string, width?: number, height?: number }>}
 */
export async function saveCustomBackdrop(file, deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const fail = (errorCode) => ({
    ok: false,
    selection: readZenSpaceBackdropSelection(storage),
    errorCode
  });
  const valid = validateZenSpaceBackdropFile(file);
  if (!valid.ok) return fail(valid.errorCode);

  const factory = 'indexedDB' in deps ? deps.indexedDB : defaultIndexedDb();
  if (!factory || typeof factory.open !== 'function') {
    return fail(ZEN_SPACE_BACKDROP_ERROR.STORAGE_UNAVAILABLE);
  }

  const process = deps.processImage || processZenSpaceBackdropImage;
  let processed;
  try {
    processed = await process(/** @type {any} */ (file), deps.processDeps || {});
  } catch {
    processed = { ok: false, errorCode: ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE };
  }
  if (!processed || !processed.ok || !processed.blob) {
    return fail(processed?.errorCode || ZEN_SPACE_BACKDROP_ERROR.INVALID_IMAGE);
  }

  let db = null;
  try {
    db = await openDb(factory);
    await runTx(db, 'readwrite', (store) =>
      store.put({
        id: ZEN_SPACE_BACKDROP_RECORD_ID,
        blob: processed.blob,
        mime: processed.mime || processed.blob.type || '',
        width: processed.width || 0,
        height: processed.height || 0,
        updatedAt: now()
      })
    );
  } catch (err) {
    return fail(
      isZenSpaceBackdropQuotaError(err)
        ? ZEN_SPACE_BACKDROP_ERROR.STORAGE_FULL
        : ZEN_SPACE_BACKDROP_ERROR.STORAGE_UNAVAILABLE
    );
  } finally {
    try {
      db?.close?.();
    } catch {
      // ignore
    }
  }

  writeSelection({ mode: ZEN_SPACE_BACKDROP_CUSTOM_MODE, hasCustom: true }, storage);
  const selection = readZenSpaceBackdropSelection(storage);
  emitChange({ reason: 'upload', selection });
  return { ok: true, selection, width: processed.width, height: processed.height };
}

/**
 * Remove the custom image. If it was active, fall back to preset-1.
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ ok: boolean, selection: any, errorCode?: string }>}
 */
export async function clearCustomBackdrop(deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const removed = await deleteCustomRecord(deps);
  const current = readZenSpaceBackdropSelection(storage);
  const mode =
    current.mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE
      ? ZEN_SPACE_BACKDROP_DEFAULT_MODE
      : current.mode;
  writeSelection({ mode, hasCustom: false }, storage);
  const selection = readZenSpaceBackdropSelection(storage);
  emitChange({ reason: 'clear-custom', selection });
  return removed.ok ? { ok: true, selection } : { ok: false, selection, errorCode: removed.errorCode };
}

/**
 * Restore the default preset-1 and drop the custom image.
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ ok: boolean, selection: any, errorCode?: string }>}
 */
export async function restoreDefaultBackdrop(deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const removed = await deleteCustomRecord(deps);
  writeSelection({ mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, hasCustom: false }, storage);
  const selection = readZenSpaceBackdropSelection(storage);
  emitChange({ reason: 'restore-default', selection });
  return removed.ok ? { ok: true, selection } : { ok: false, selection, errorCode: removed.errorCode };
}

/**
 * Resolve what the backdrop layer should show.
 * Custom selected but blob missing / IndexedDB unavailable -> preset-1.
 * @param {ZenSpaceBackdropStorageDeps} [deps]
 * @returns {Promise<{ mode: string, kind: 'preset' | 'custom', src?: string, blob?: Blob, fellBack: boolean }>}
 */
export async function resolveZenSpaceBackdropSource(deps = {}) {
  const storage = 'storage' in deps ? deps.storage : defaultStorage();
  const selection = readZenSpaceBackdropSelection(storage);
  if (selection.mode === ZEN_SPACE_BACKDROP_CUSTOM_MODE) {
    const row = await loadCustomBackdrop(deps);
    if (row) return { mode: ZEN_SPACE_BACKDROP_CUSTOM_MODE, kind: 'custom', blob: row.blob, fellBack: false };
    const fallback = getZenSpaceBackdropPreset(ZEN_SPACE_BACKDROP_DEFAULT_MODE);
    return { mode: ZEN_SPACE_BACKDROP_DEFAULT_MODE, kind: 'preset', src: fallback.src, fellBack: true };
  }
  const preset =
    getZenSpaceBackdropPreset(selection.mode) ||
    getZenSpaceBackdropPreset(ZEN_SPACE_BACKDROP_DEFAULT_MODE);
  return { mode: preset.mode, kind: 'preset', src: preset.src, fellBack: false };
}

/**
 * T125: persist the follow-daylight preference inside the existing backdrop record
 * (no new localStorage key) and notify backdrop + picker subscribers.
 * @param {Storage | null | undefined} storage
 * @param {boolean} enabled
 * @returns {{ ok: boolean, followDaylight: boolean }}
 */
export function writeFollowDaylightPreference(storage, enabled) {
  const target = storage === undefined ? defaultStorage() : storage;
  const current = readZenSpaceBackdropSelection(target);
  const next = enabled !== false;
  const written = writeSelection(
    { mode: current.mode, hasCustom: current.hasCustom, followDaylight: next },
    target
  );
  const followDaylight = written ? next : readFollowDaylightPreference(target);
  emitChange({
    reason: 'follow-daylight',
    selection: readZenSpaceBackdropSelection(target),
    followDaylight
  });
  return { ok: written, followDaylight };
}

/**
 * Persist the custom-backdrop grounding fine tune (clamped) and notify subscribers
 * so the stage offset updates live while the slider moves.
 * @param {unknown} offsetPx
 * @param {Storage | null | undefined} [storage]
 * @returns {{ ok: boolean, customGroundOffsetY: number }}
 */
export function writeCustomGroundOffset(offsetPx, storage = defaultStorage()) {
  const current = readZenSpaceBackdropSelection(storage);
  const next = clampYinCustomGroundOffset(offsetPx);
  const written = writeSelection(
    { mode: current.mode, hasCustom: current.hasCustom, customGroundOffsetY: next },
    storage
  );
  const customGroundOffsetY = written ? next : readCustomGroundOffset(storage);
  emitChange({
    reason: 'custom-ground-offset',
    selection: readZenSpaceBackdropSelection(storage),
    customGroundOffsetY
  });
  return { ok: written, customGroundOffsetY };
}
