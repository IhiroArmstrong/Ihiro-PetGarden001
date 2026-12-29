/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 #3 — injectable storage adapter for gentle pattern noticing.
 *
 * Default is in-memory only; this knife registers no storage key and writes
 * no literal storage key. A later knife may inject a persistent adapter.
 * Pattern noticing is OFF by default. Corrupt data degrades to the default
 * (off, empty).
 */

export const REFLECTION_COMPANION_OBSERVATION_STATUSES = Object.freeze(['pending', 'confirmed']);
export const REFLECTION_COMPANION_MAX_OBSERVATIONS = 100;

export function defaultReflectionCompanionState() {
  return { optInEnabled: false, observations: [], nextSeq: 1 };
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeQuote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = cleanText(raw.text);
  if (!text || raw.at == null || raw.at === '') return null;
  const quote = { text, at: raw.at };
  if (typeof raw.source === 'string' && raw.source) quote.source = raw.source;
  return quote;
}

function normalizeObservation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = cleanText(raw.id);
  const observationText = cleanText(raw.observationText);
  if (!id || !observationText) return null;
  if (!REFLECTION_COMPANION_OBSERVATION_STATUSES.includes(raw.status)) return null;
  const evidence = (Array.isArray(raw.evidence) ? raw.evidence : []).map(normalizeQuote).filter(Boolean);
  if (evidence.length < 2) return null;
  const row = {
    id,
    status: raw.status,
    observationText,
    evidence,
    locale: typeof raw.locale === 'string' ? raw.locale : 'en',
    capabilityId: typeof raw.capabilityId === 'string' ? raw.capabilityId : null,
    createdAt: raw.createdAt ?? null,
    corrected: raw.corrected === true
  };
  if (raw.status === 'confirmed') row.confirmedAt = raw.confirmedAt ?? null;
  return row;
}

/** @param {unknown} raw */
export function normalizeReflectionCompanionState(raw) {
  let data = raw;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return defaultReflectionCompanionState();
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return defaultReflectionCompanionState();
  }
  const observations = (Array.isArray(data.observations) ? data.observations : [])
    .map(normalizeObservation)
    .filter(Boolean)
    .slice(-REFLECTION_COMPANION_MAX_OBSERVATIONS);
  const nextSeq = Number.isInteger(data.nextSeq) && data.nextSeq > 0 ? data.nextSeq : observations.length + 1;
  return { optInEnabled: data.optInEnabled === true, observations, nextSeq };
}

/**
 * In-memory adapter. `read()` returns the stored value as-is; callers
 * normalize it.
 * @param {unknown} [seed]
 */
export function createMemoryReflectionCompanionAdapter(seed) {
  let value = seed === undefined ? defaultReflectionCompanionState() : seed;
  return {
    kind: 'memory',
    read() {
      return value;
    },
    write(next) {
      value = next;
    },
    clear() {
      value = defaultReflectionCompanionState();
    }
  };
}

export function readReflectionCompanionState(adapter) {
  try {
    if (!adapter || typeof adapter.read !== 'function') return defaultReflectionCompanionState();
    return normalizeReflectionCompanionState(adapter.read());
  } catch {
    return defaultReflectionCompanionState();
  }
}

export function writeReflectionCompanionState(adapter, state) {
  if (!adapter || typeof adapter.write !== 'function') return false;
  try {
    adapter.write(normalizeReflectionCompanionState(state));
    return true;
  } catch {
    return false;
  }
}
