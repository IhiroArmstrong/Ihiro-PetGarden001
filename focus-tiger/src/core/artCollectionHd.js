/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * High-resolution bytes arrive only from a server grant URL.
 * A local "owned" flag is not an input here.
 */

const DB_NAME = 'focus-tiger-art-hd';
const DB_VERSION = 1;
const STORE = 'sheets';

/**
 * @param {IDBRequest} req
 */
function idbReq(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('idb_error'));
  });
}

export function createMemoryArtHdCache() {
  /** @type {Map<string, { artId: string, receiptId: string, blob: Blob }>} */
  const map = new Map();
  return {
    async get(artId) {
      return map.get(artId) || null;
    },
    async put(record) {
      const prev = map.get(record.artId);
      if (prev && prev.receiptId === record.receiptId && prev.blob.size === record.blob.size) {
        return false;
      }
      map.set(record.artId, record);
      return true;
    }
  };
}

/**
 * @param {IDBDatabase} db
 */
export function createIdbArtHdCache(db) {
  const store = (mode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    async get(artId) {
      return (await idbReq(store('readonly').get(artId))) || null;
    },
    async put(record) {
      const prev = await idbReq(store('readonly').get(record.artId));
      if (
        prev &&
        prev.receiptId === record.receiptId &&
        prev.blob?.size === record.blob.size
      ) {
        return false;
      }
      await idbReq(store('readwrite').put(record));
      return true;
    }
  };
}

function isBlobLike(blob) {
  return (
    !!blob &&
    typeof blob === 'object' &&
    typeof blob.size === 'number' &&
    (typeof Blob === 'undefined' || blob instanceof Blob)
  );
}

let defaultCachePromise = null;

export function openArtHdCache(factory = globalThis.indexedDB) {
  let open;
  try {
    if (!factory?.open) return Promise.resolve(null);
    // Can throw synchronously (SecurityError when storage is blocked).
    open = () => factory.open(DB_NAME, DB_VERSION);
  } catch {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let req;
    try {
      req = open();
    } catch {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = (value) => {
      if (settled) return false;
      settled = true;
      resolve(value);
      return true;
    };
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'artId' });
      }
    };
    req.onsuccess = () => {
      if (!finish(createIdbArtHdCache(req.result))) {
        // Open completed after we already gave up (e.g. it was blocked):
        // close the late connection instead of leaking it.
        try {
          req.result?.close?.();
        } catch {
          /* ignore */
        }
      }
    };
    req.onerror = () => finish(null);
    // Another connection holds an older version open: do not hang callers forever.
    req.onblocked = () => finish(null);
  });
}

async function defaultCache() {
  if (!defaultCachePromise) {
    defaultCachePromise = openArtHdCache().then(
      (store) => {
        // Do not memoise a failed open; a later call may succeed.
        if (!store) defaultCachePromise = null;
        return store;
      },
      () => {
        defaultCachePromise = null;
        return null;
      }
    );
  }
  return defaultCachePromise;
}

/**
 * @param {string} artId
 * @param {{ get: (id: string) => Promise<any> } | null} [cache]
 */
export async function readArtHd(artId, cache) {
  const store = cache || (await defaultCache());
  if (!store) return null;
  try {
    const record = await store.get(artId);
    // A corrupt row whose bytes are not a Blob would make callers'
    // URL.createObjectURL throw; treat it as a cache miss so the preview stays.
    if (!record || !isBlobLike(record.blob)) return null;
    return record;
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   artId?: string,
 *   receiptId?: string,
 *   url?: string,
 *   fetchImpl?: typeof fetch,
 *   cache?: { get: Function, put: Function } | null,
 *   resolveUrl?: (url: string) => string
 * }} input
 */
export async function cacheIssuedArtHd(input = {}) {
  const artId = String(input.artId || '');
  const receiptId = String(input.receiptId || '');
  const url = String(input.url || '');
  if (!artId || !receiptId || !url) return { ok: false, reason: 'missing_grant' };
  const fetchImpl = input.fetchImpl || globalThis.fetch;
  const store = input.cache || (await defaultCache());
  if (typeof fetchImpl !== 'function' || !store) return { ok: false, reason: 'unavailable' };
  let href;
  try {
    href = input.resolveUrl ? input.resolveUrl(url) : url;
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  let response;
  try {
    response = await fetchImpl(href);
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!response || response.ok !== true) return { ok: false, reason: 'denied' };
  let blob;
  try {
    blob = await response.blob();
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!isBlobLike(blob) || blob.size < 8) return { ok: false, reason: 'empty' };
  try {
    const wrote = await store.put({ artId, receiptId, blob });
    return { ok: true, wrote };
  } catch {
    // Quota / closed DB / transaction failure: report instead of rejecting
    // into fire-and-forget callers (void cacheArtHdGrants(...)).
    return { ok: false, reason: 'unavailable' };
  }
}
