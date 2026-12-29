/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T146-K1 — Clarity Moments (Before & After Reflection): pure local storage.
 *
 * A Clarity Moment keeps the user's own two short lines around one practice:
 *   { id, practiceType: 'breathing' | 'sit' | 'grounding', createdAt, beforeText, afterText }
 *
 * - Device-local only. No network, no cloud, no telemetry.
 * - Safety: any line that hits the live safety layer is dropped entirely, both
 *   on write and again on every read / export. The check is 100%
 *   `isInnerMirrorCrisis` from innerMirror/innerMirrorCrisis.js (no own word list).
 * - Corrupt JSON, non-array payloads, malformed rows and missing / throwing
 *   storage degrade to an empty list without throwing.
 * - Both keys are on the DEV reset whitelist and classified reset-only in
 *   localBackupStorageRegistry.js (same as Quiet Reflection / Inner Capability).
 */

import {
  CLARITY_MOMENTS_STORAGE_KEY,
  CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY
} from '../localStateKeys.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

export { CLARITY_MOMENTS_STORAGE_KEY, CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY };

export const CLARITY_MOMENT_PRACTICE_TYPES = Object.freeze(['breathing', 'sit', 'grounding']);
export const CLARITY_MOMENT_TEXT_MAX_CHARS = 280;
/** Default for "Before & After Reflection" auto-ask: on, until the user turns it off. */
export const BEFORE_AFTER_PROMPT_DEFAULT_ENABLED = true;

const PRACTICE_TYPE_SET = new Set(CLARITY_MOMENT_PRACTICE_TYPES);

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (storage === null) return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Trim, collapse whitespace and cap one user line. Non-strings become ''.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeClarityMomentText(value) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  return Array.from(text).slice(0, CLARITY_MOMENT_TEXT_MAX_CHARS).join('');
}

/**
 * @param {unknown} value
 * @returns {'breathing' | 'sit' | 'grounding' | null}
 */
export function normalizeClarityPracticeType(value) {
  if (typeof value !== 'string') return null;
  const type = value.trim().toLowerCase();
  return PRACTICE_TYPE_SET.has(type) ? /** @type {any} */ (type) : null;
}

function normalizeCreatedAt(value, fallbackMs) {
  let ms = NaN;
  if (typeof value === 'number' && Number.isFinite(value)) ms = value;
  else if (value instanceof Date) ms = value.getTime();
  else if (typeof value === 'string' && value.trim()) ms = Date.parse(value);
  if (!Number.isFinite(ms) && Number.isFinite(fallbackMs)) ms = fallbackMs;
  if (!Number.isFinite(ms)) return null;
  try {
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

function newId() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return 'cm-' + globalThis.crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return 'cm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/**
 * True when either line hits the shared safety layer. Never throws.
 * @param {{ beforeText?: unknown, afterText?: unknown }} entry
 * @param {string} [locale]
 */
export function isClarityMomentCrisis(entry, locale) {
  const lines = [entry?.beforeText, entry?.afterText];
  for (const line of lines) {
    const text = typeof line === 'string' ? line.trim() : '';
    if (!text) continue;
    try {
      if (isInnerMirrorCrisis({ text, locale: typeof locale === 'string' ? locale : 'en' }) === true) {
        return true;
      }
    } catch {
      // Fail closed: if the safety layer cannot answer, do not keep the line.
      return true;
    }
  }
  return false;
}

/**
 * Normalize one stored / incoming row. Returns null for malformed rows,
 * unknown practice types and rows with both lines empty.
 * @param {unknown} raw
 * @param {{ fallbackNowMs?: number }} [opts]
 */
export function normalizeClarityMoment(raw, opts = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const practiceType = normalizeClarityPracticeType(raw.practiceType);
  if (!practiceType) return null;
  const beforeText = normalizeClarityMomentText(raw.beforeText);
  const afterText = normalizeClarityMomentText(raw.afterText);
  if (!beforeText && !afterText) return null;
  const createdAt = normalizeCreatedAt(raw.createdAt, opts.fallbackNowMs);
  if (!createdAt) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : newId();
  return { id, practiceType, createdAt, beforeText, afterText };
}

function readRawList(storage) {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(CLARITY_MOMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.moments)) return parsed.moments;
    return [];
  } catch {
    return [];
  }
}

function writeList(storage, list) {
  const store = resolveStorage(storage);
  if (!store || typeof store.setItem !== 'function') return false;
  try {
    store.setItem(CLARITY_MOMENTS_STORAGE_KEY, JSON.stringify({ version: 1, moments: list }));
    return true;
  } catch {
    return false;
  }
}

/** Valid, non-crisis rows, newest first. Internal (mutable copies). */
function readCleanList(storage, locale) {
  const out = [];
  const seen = new Set();
  for (const raw of readRawList(storage)) {
    const rec = normalizeClarityMoment(raw);
    if (!rec) continue;
    if (seen.has(rec.id)) continue;
    if (isClarityMomentCrisis(rec, locale)) continue;
    seen.add(rec.id);
    out.push(rec);
  }
  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
}

function applyLimit(list, limit) {
  const n = Number(limit);
  if (limit === undefined || limit === null || !Number.isFinite(n) || n < 0) return list;
  return list.slice(0, Math.floor(n));
}

/**
 * Save one Clarity Moment. Never throws.
 *
 * @param {{ id?: string, practiceType: string, createdAt?: string | number | Date, beforeText?: string, afterText?: string }} entry
 * @param {{ storage?: Storage | null, now?: Date | number, locale?: string }} [opts]
 * @returns {{ ok: boolean, reason?: 'empty' | 'crisis' | 'invalid-practice-type' | 'storage-unavailable', moment?: object }}
 */
export function saveClarityMoment(entry, opts = {}) {
  const src = entry && typeof entry === 'object' ? entry : {};
  const practiceType = normalizeClarityPracticeType(src.practiceType);
  if (!practiceType) return { ok: false, reason: 'invalid-practice-type' };
  const beforeText = normalizeClarityMomentText(src.beforeText);
  const afterText = normalizeClarityMomentText(src.afterText);
  if (!beforeText && !afterText) return { ok: false, reason: 'empty' };
  if (isClarityMomentCrisis({ beforeText, afterText }, opts.locale)) {
    return { ok: false, reason: 'crisis' };
  }
  const nowMs = normalizeCreatedAt(opts.now ?? Date.now(), Date.now());
  const moment = normalizeClarityMoment(
    { ...src, practiceType, beforeText, afterText, id: typeof src.id === 'string' && src.id.trim() ? src.id : newId() },
    { fallbackNowMs: Date.parse(nowMs) }
  );
  if (!moment) return { ok: false, reason: 'empty' };
  const existing = readRawList(opts.storage)
    .map((row) => normalizeClarityMoment(row))
    .filter((row) => row && row.id !== moment.id);
  const ok = writeList(opts.storage, [moment, ...existing]);
  if (!ok) return { ok: false, reason: 'storage-unavailable' };
  return { ok: true, moment: { ...moment } };
}

/**
 * Clarity Moments, newest first. Crisis rows in raw storage are filtered out.
 * @param {{ storage?: Storage | null, limit?: number, locale?: string }} [opts]
 */
export function listClarityMoments(opts = {}) {
  return applyLimit(readCleanList(opts.storage, opts.locale), opts.limit).map((m) => ({ ...m }));
}

/**
 * @param {string} id
 * @param {{ storage?: Storage | null }} [opts]
 * @returns {boolean} true when a row with that id was removed
 */
export function deleteClarityMoment(id, opts = {}) {
  const target = typeof id === 'string' ? id.trim() : '';
  if (!target) return false;
  const raw = readRawList(opts.storage);
  const kept = raw.filter((row) => !(row && typeof row === 'object' && String(row.id ?? '').trim() === target));
  if (kept.length === raw.length) return false;
  return writeList(opts.storage, kept);
}

/**
 * @param {{ storage?: Storage | null }} [opts]
 * @returns {boolean}
 */
export function clearClarityMoments(opts = {}) {
  const store = resolveStorage(opts.storage);
  if (!store) return false;
  try {
    if (typeof store.removeItem === 'function') {
      store.removeItem(CLARITY_MOMENTS_STORAGE_KEY);
      return true;
    }
    return writeList(store, []);
  } catch {
    return false;
  }
}

/**
 * Read-only evidence for T145-K2 (innerCapability 5th local source).
 * Returns frozen, defensively cloned, newest-first, non-crisis records.
 * Never writes.
 *
 * @param {{ storage?: Storage | null, limit?: number, locale?: string }} [opts]
 * @returns {Readonly<{ source: 'clarity_moments', count: number, moments: ReadonlyArray<Readonly<object>> }>}
 */
export function readClarityMomentsEvidence(opts = {}) {
  const moments = Object.freeze(
    listClarityMoments(opts).map((m) => Object.freeze({ ...m }))
  );
  return Object.freeze({ source: 'clarity_moments', count: moments.length, moments });
}

/** Alias with the export-style name. */
export const exportClarityMomentsReadOnly = readClarityMomentsEvidence;

/**
 * Whether the Before & After Reflection prompt is auto-asked. Default ON.
 * @param {{ storage?: Storage | null }} [opts]
 * @returns {boolean}
 */
export function getBeforeAfterPromptEnabled(opts = {}) {
  const store = resolveStorage(opts.storage);
  if (!store) return BEFORE_AFTER_PROMPT_DEFAULT_ENABLED;
  try {
    const raw = store.getItem(CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY);
    if (raw === null || raw === undefined || raw === '') return BEFORE_AFTER_PROMPT_DEFAULT_ENABLED;
    if (raw === 'false' || raw === '0') return false;
    if (raw === 'true' || raw === '1') return true;
    const parsed = JSON.parse(raw);
    if (typeof parsed === 'boolean') return parsed;
    if (parsed && typeof parsed === 'object' && typeof parsed.enabled === 'boolean') return parsed.enabled;
    return BEFORE_AFTER_PROMPT_DEFAULT_ENABLED;
  } catch {
    return BEFORE_AFTER_PROMPT_DEFAULT_ENABLED;
  }
}

/**
 * One-click off / on for the Before & After Reflection prompt.
 * @param {boolean} enabled
 * @param {{ storage?: Storage | null }} [opts]
 * @returns {boolean} true when persisted
 */
export function setBeforeAfterPromptEnabled(enabled, opts = {}) {
  const store = resolveStorage(opts.storage);
  if (!store || typeof store.setItem !== 'function') return false;
  try {
    store.setItem(
      CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY,
      JSON.stringify({ version: 1, enabled: Boolean(enabled) })
    );
    return true;
  } catch {
    return false;
  }
}
