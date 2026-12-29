/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K1 — pure local Inner Capability timeline.
 *
 * Holds only moments the user explicitly confirmed, plus the cooldown clock
 * (last prompt / confirm / dismiss time, globally and per capability).
 * Nothing is written here automatically. Corrupt JSON degrades to empty.
 * The key is on the DEV reset whitelist and classified reset-only (never
 * practice-backup export), like Quiet Reflection and Inner Mirror.
 */

import { INNER_CAPABILITY_STORAGE_KEY } from '../localStateKeys.js';
import { INNER_CAPABILITY_IDS, isInnerCapabilityId } from './innerCapabilityCatalog.js';
import { parseInnerCapabilityTime } from './innerCapabilitySources.js';

export { INNER_CAPABILITY_STORAGE_KEY };

export const INNER_CAPABILITY_MAX_MOMENTS = 200;
export const INNER_CAPABILITY_ORIGINS = Object.freeze(['paired_quotes', 'self_check']);

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (storage === null) return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function cleanText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function isoOrEmpty(value) {
  return typeof value === 'string' && parseInnerCapabilityTime(value) != null ? value : '';
}

function normalizeQuote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = cleanText(raw.text);
  const at = isoOrEmpty(raw.at);
  if (!text || !at) return null;
  const quote = { text, at };
  if (typeof raw.source === 'string' && raw.source) quote.source = raw.source;
  if (typeof raw.ref === 'string' && raw.ref) quote.ref = raw.ref;
  return quote;
}

function normalizeMoment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const capabilityId = raw.capabilityId;
  const confirmedAt = isoOrEmpty(raw.confirmedAt);
  const origin = raw.origin;
  if (!id || !isInnerCapabilityId(capabilityId) || !confirmedAt) return null;
  if (!INNER_CAPABILITY_ORIGINS.includes(origin)) return null;
  if (origin === 'paired_quotes') {
    const earlier = normalizeQuote(raw.earlier);
    const recent = normalizeQuote(raw.recent);
    if (!earlier || !recent) return null;
    return { id, capabilityId, confirmedAt, origin, earlier, recent };
  }
  const moment = { id, capabilityId, confirmedAt, origin };
  const text = cleanText(raw.text);
  if (text) moment.text = text;
  return moment;
}

function normalizeClock(raw) {
  const out = { lastGlobalAt: '', byCapability: {} };
  if (!raw || typeof raw !== 'object') return out;
  out.lastGlobalAt = isoOrEmpty(raw.lastGlobalAt);
  const by = raw.byCapability;
  if (by && typeof by === 'object' && !Array.isArray(by)) {
    for (const id of INNER_CAPABILITY_IDS) {
      const at = isoOrEmpty(by[id]);
      if (at) out.byCapability[id] = at;
    }
  }
  return out;
}

/**
 * @param {unknown} raw
 */
export function normalizeInnerCapabilityState(raw) {
  const timeline = [];
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray(raw.timeline)) {
    for (const row of raw.timeline) {
      const moment = normalizeMoment(row);
      if (moment) timeline.push(moment);
    }
  }
  return {
    version: 1,
    timeline: timeline.slice(-INNER_CAPABILITY_MAX_MOMENTS),
    cooldown: normalizeClock(raw && typeof raw === 'object' ? raw.cooldown : null)
  };
}

/**
 * @param {unknown} [storage]
 */
export function readInnerCapabilityState(storage) {
  const store = resolveStorage(storage);
  if (!store) return normalizeInnerCapabilityState(null);
  try {
    const raw = store.getItem(INNER_CAPABILITY_STORAGE_KEY);
    if (!raw) return normalizeInnerCapabilityState(null);
    return normalizeInnerCapabilityState(JSON.parse(raw));
  } catch {
    return normalizeInnerCapabilityState(null);
  }
}

/**
 * @param {unknown} storage
 * @param {object} state
 */
export function writeInnerCapabilityState(storage, state) {
  const store = resolveStorage(storage);
  const next = normalizeInnerCapabilityState(state);
  if (!store || typeof store.setItem !== 'function') return { ok: false, reason: 'no-storage', state: next };
  try {
    store.setItem(INNER_CAPABILITY_STORAGE_KEY, JSON.stringify(next));
    return { ok: true, state: next };
  } catch {
    return { ok: false, reason: 'persist-failed', state: next };
  }
}

/**
 * Confirmed moments, oldest first. Optional capability filter.
 * @param {unknown} [storage]
 * @param {{ capabilityId?: string }} [opts]
 */
export function listInnerCapabilityTimeline(storage, opts = {}) {
  const rows = readInnerCapabilityState(storage).timeline;
  const filtered = isInnerCapabilityId(opts.capabilityId)
    ? rows.filter((row) => row.capabilityId === opts.capabilityId)
    : rows;
  return filtered
    .slice()
    .sort((a, b) => String(a.confirmedAt).localeCompare(String(b.confirmedAt)))
    .map((row) => structuredClone(row));
}

/**
 * @param {unknown} storage
 * @param {string} id
 */
export function deleteInnerCapabilityMoment(storage, id) {
  const state = readInnerCapabilityState(storage);
  const key = typeof id === 'string' ? id : '';
  const kept = state.timeline.filter((row) => row.id !== key);
  if (kept.length === state.timeline.length) return { ok: false, reason: 'missing', state };
  const written = writeInnerCapabilityState(storage, { ...state, timeline: kept });
  return { ...written, removed: state.timeline.length - kept.length };
}

/**
 * Remove the whole Inner Capability key (timeline and cooldown).
 * @param {unknown} storage
 */
export function clearInnerCapabilityState(storage) {
  const store = resolveStorage(storage);
  const empty = normalizeInnerCapabilityState(null);
  if (!store) return { ok: false, reason: 'no-storage', state: empty };
  try {
    store.removeItem(INNER_CAPABILITY_STORAGE_KEY);
    return { ok: true, state: empty };
  } catch {
    return { ok: false, reason: 'persist-failed', state: empty };
  }
}

export function getInnerCapabilityState(storage) {
  return readInnerCapabilityState(storage);
}
