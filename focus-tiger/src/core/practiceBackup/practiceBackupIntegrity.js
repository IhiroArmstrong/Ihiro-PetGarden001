/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T159 — Deterministic, zero-dependency integrity manifest for local backup
 * JSON files. Backward-compatible: older backup files without an `integrity`
 * field still pass validation; files carrying `integrity` must match their
 * canonical payload digest and store counts.
 */

export const PRACTICE_BACKUP_INTEGRITY_VERSION = 1;
export const PRACTICE_BACKUP_MAX_IMPORT_BYTES = 16 * 1024 * 1024;

/**
 * Deterministic JSON canonicalizer (sorted object keys, safe against cycles).
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJsonStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => (item === undefined ? 'null' : canonicalJsonStringify(item))).join(',') + ']';
  }
  const obj = /** @type {Record<string, unknown>} */ (value);
  const keys = Object.keys(obj).sort();
  const parts = [];
  for (const key of keys) {
    const val = obj[key];
    if (val === undefined) continue;
    parts.push(JSON.stringify(key) + ':' + canonicalJsonStringify(val));
  }
  return '{' + parts.join(',') + '}';
}

/**
 * 64-bit FNV-1a digest over UTF-8 code points (synchronous, zero Node/WebCrypto dependency).
 * @param {string} input
 * @returns {string} 16-char lowercase hex string
 */
export function fnv1a64Hex(input) {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < input.length; i += 1) {
    const code = BigInt(input.charCodeAt(i));
    hash ^= code & 0xffn;
    hash = (hash * prime) & mask;
    if (code > 0xffn) {
      hash ^= (code >> 8n) & 0xffn;
      hash = (hash * prime) & mask;
    }
  }
  return hash.toString(16).padStart(16, '0');
}

/**
 * Count how many non-empty stores & local records a backup snapshot carries.
 * @param {Record<string, unknown> | null | undefined} snapshot
 * @returns {{ storeCount: number, nonEmptyStoreCount: number, localSentenceCount: number, totalItems: number }}
 */
export function countBackupSnapshotRecords(snapshot) {
  const stores =
    snapshot && typeof snapshot.stores === 'object' && snapshot.stores && !Array.isArray(snapshot.stores)
      ? /** @type {Record<string, unknown>} */ (snapshot.stores)
      : {};
  const keys = Object.keys(stores);
  let nonEmptyStoreCount = 0;
  let itemCount = 0;
  for (const key of keys) {
    const val = stores[key];
    if (val == null) continue;
    if (typeof val === 'string') {
      if (val.trim().length > 0) {
        nonEmptyStoreCount += 1;
        itemCount += 1;
      }
      continue;
    }
    if (Array.isArray(val)) {
      if (val.length > 0) {
        nonEmptyStoreCount += 1;
        itemCount += val.length;
      }
      continue;
    }
    if (typeof val === 'object') {
      const rec = /** @type {Record<string, unknown>} */ (val);
      const listField =
        Array.isArray(rec.days)
          ? rec.days
          : Array.isArray(rec.entries)
            ? rec.entries
            : Array.isArray(rec.items)
              ? rec.items
              : Array.isArray(rec.rituals)
                ? rec.rituals
                : Array.isArray(rec.goals)
                  ? rec.goals
                  : Array.isArray(rec.moments)
                    ? rec.moments
                    : Array.isArray(rec.records)
                      ? rec.records
                      : Array.isArray(rec.awardedIds)
                        ? rec.awardedIds
                        : null;
      if (listField) {
        if (listField.length > 0) {
          nonEmptyStoreCount += 1;
          itemCount += listField.length;
        }
      } else if (rec.weeks && typeof rec.weeks === 'object' && !Array.isArray(rec.weeks)) {
        const weekCount = Object.keys(rec.weeks).length;
        if (weekCount > 0) {
          nonEmptyStoreCount += 1;
          itemCount += weekCount;
        }
      } else if (Object.keys(rec).length > 0) {
        nonEmptyStoreCount += 1;
        itemCount += 1;
      }
    }
  }
  const localSentences =
    snapshot &&
    typeof snapshot.localSentences === 'object' &&
    snapshot.localSentences &&
    Array.isArray(/** @type {any} */ (snapshot.localSentences).entries)
      ? /** @type {any} */ (snapshot.localSentences).entries.length
      : 0;
  return {
    storeCount: keys.length,
    nonEmptyStoreCount,
    localSentenceCount: localSentences,
    totalItems: itemCount + localSentences
  };
}

/**
 * Compute integrity manifest for a backup snapshot (excluding `integrity` itself).
 * @param {Record<string, unknown>} snapshot
 */
export function computePracticeBackupIntegrity(snapshot) {
  const payload = {
    schemaVersion: snapshot?.schemaVersion ?? null,
    savedAt: snapshot?.savedAt ?? null,
    stores: snapshot?.stores ?? {},
    ...(Object.prototype.hasOwnProperty.call(snapshot || {}, 'localSentences')
      ? { localSentences: snapshot.localSentences }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(snapshot || {}, 'companionFiles')
      ? { companionFiles: snapshot.companionFiles }
      : {})
  };
  const counts = countBackupSnapshotRecords(snapshot);
  return {
    version: PRACTICE_BACKUP_INTEGRITY_VERSION,
    algorithm: 'fnv1a64',
    storeCount: counts.storeCount,
    nonEmptyStoreCount: counts.nonEmptyStoreCount,
    digest: fnv1a64Hex(canonicalJsonStringify(payload))
  };
}

/**
 * Verify integrity manifest when present on a parsed backup object.
 * Older backups without `integrity` return `{ ok: true, verified: false }`.
 * @param {Record<string, unknown>} parsed
 * @returns {{ ok: true, verified: boolean } | { ok: false, reason: 'integrity_mismatch' }}
 */
export function verifyPracticeBackupIntegrity(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, reason: 'integrity_mismatch' };
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'integrity') || parsed.integrity == null) {
    return { ok: true, verified: false };
  }
  const manifest = parsed.integrity;
  if (typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ok: false, reason: 'integrity_mismatch' };
  }
  const m = /** @type {Record<string, unknown>} */ (manifest);
  if (
    m.version !== PRACTICE_BACKUP_INTEGRITY_VERSION ||
    m.algorithm !== 'fnv1a64' ||
    typeof m.digest !== 'string' ||
    !/^[0-9a-f]{16}$/.test(m.digest)
  ) {
    return { ok: false, reason: 'integrity_mismatch' };
  }
  const expected = computePracticeBackupIntegrity(parsed);
  if (
    m.digest !== expected.digest ||
    m.storeCount !== expected.storeCount ||
    m.nonEmptyStoreCount !== expected.nonEmptyStoreCount
  ) {
    return { ok: false, reason: 'integrity_mismatch' };
  }
  return { ok: true, verified: true };
}
