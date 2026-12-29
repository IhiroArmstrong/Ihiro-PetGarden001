/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2d — read-only data bridge for ReflectionPeriodicLookbackUI.
 *
 * The caller injects an adapter with read(). The returned object can be passed
 * directly to ui.open() or ui.mountEmbedded(). This module writes nothing,
 * stores nothing and mounts nothing.
 */

import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../innerMirror/innerMirrorCrisis.js';

const CRISIS_FLAGS = [
  'semanticCrisis',
  'crisis',
  'isCrisis',
  'crisisBlocked',
  'crisisSeen',
  'triggersGenerationLock'
];
const MOMENT_CONTENT = ['text', 'momentText', 'quote', 'observationText'];
const ATTACHED_CONTEXT = ['originalText', 'userText', 'confideText'];

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeLocale(locale) {
  const value = clean(locale).toLowerCase();
  if (value.startsWith('ja')) return 'ja';
  if (value.startsWith('zh')) return 'zh';
  return 'en';
}

function isThenable(value) {
  return Boolean(value) && (typeof value === 'object' || typeof value === 'function') &&
    typeof value.then === 'function';
}

function absorb(value) {
  try {
    Promise.resolve(value).catch(() => {});
  } catch {
    // Fail closed without surfacing underlying errors.
  }
}

function emptyInput() {
  return { moments: [], observations: [], optInEnabled: false };
}

function flaggedCrisis(row) {
  if (!isRecord(row)) return false;
  return (
    CRISIS_FLAGS.some((flag) => Boolean(row[flag])) ||
    row.verdict === 'late_crisis' ||
    row.status === 'crisis' ||
    isInnerMirrorCrisisRoute(row.route)
  );
}

function removed(row) {
  return row.deleted === true || row.declined === true || row.skipped === true;
}

function readId(row) {
  if (typeof row.id === 'string' && row.id.trim()) return row.id;
  if (typeof row.id === 'number' && Number.isFinite(row.id)) return String(row.id);
  return '';
}

function timeValue(value) {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : '';
  }
  return '';
}

function activelySaved(m) {
  if (m.userSaved !== true && m.userConfirmed !== true) return false;
  if (m.userSaved !== undefined && m.userSaved !== true) return false;
  if (m.userConfirmed !== undefined && m.userConfirmed !== true) return false;
  if (m.confirmed !== undefined && m.confirmed !== true) return false;
  if (m.status !== undefined && m.status !== 'confirmed' && m.status !== 'saved') return false;
  return !removed(m);
}

function confirmedObservation(o) {
  if (removed(o)) return false;
  if (o.confirmed !== undefined && o.confirmed !== true) return false;
  if (o.userConfirmed !== undefined && o.userConfirmed !== true) return false;
  if (o.userSaved !== undefined && o.userSaved !== true) return false;
  if (o.status !== undefined && o.status !== 'confirmed') return false;
  return o.status === 'confirmed' || o.confirmed === true || o.userConfirmed === true;
}

function patternAllowed(row, optedIn) {
  if (!optedIn) return false;
  if (row.optInEnabled !== undefined && row.optInEnabled !== true) return false;
  if (row.optIn !== undefined && row.optIn !== true) return false;
  return true;
}

function isPattern(row) {
  return row.origin === 'reflection_companion_pattern' || row.kind === 'observation';
}

function parseBoundary(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string' && value.trim()) return Date.parse(value);
  return NaN;
}

/**
 * Build the input accepted by ReflectionPeriodicLookbackUI.
 *
 * @param {{ read: () => unknown } | null | undefined} adapter injected; sync read()
 * @param {{
 *   locale?: string,
 *   periodLabel?: string,
 *   from?: string | number | Date,
 *   to?: string | number | Date,
 *   crisisChecker?: (opts: { text: string, locale: string }) => boolean
 * }} [options] from is inclusive, to is exclusive
 * @returns {{ moments: object[], observations: object[], optInEnabled: boolean, locale?: string, periodLabel?: string }}
 */
export function buildReflectionLookbackInput(adapter, options = {}) {
  try {
    if (!adapter || typeof adapter.read !== 'function') return emptyInput();
    let data = adapter.read();
    if (isThenable(data)) {
      absorb(data);
      return emptyInput();
    }
    if (typeof data === 'string') data = JSON.parse(data);
    if (!isRecord(data) || flaggedCrisis(data)) return emptyInput();
    if (data.moments !== undefined && !Array.isArray(data.moments)) return emptyInput();
    if (data.observations !== undefined && !Array.isArray(data.observations)) return emptyInput();
    if (data.moments === undefined && data.observations === undefined) return emptyInput();

    const opts = options == null ? {} : options;
    if (!isRecord(opts)) return emptyInput();
    const extraChecker = opts.crisisChecker;
    if (extraChecker !== undefined && typeof extraChecker !== 'function') return emptyInput();

    const locale = normalizeLocale(opts.locale);
    const optedIn = data.optInEnabled === true;

    const filtered = opts.from !== undefined || opts.to !== undefined;
    const from = opts.from === undefined ? -Infinity : parseBoundary(opts.from);
    const to = opts.to === undefined ? Infinity : parseBoundary(opts.to);
    if (filtered && (Number.isNaN(from) || Number.isNaN(to) || from >= to)) return emptyInput();

    const inPeriod = (time) => {
      if (!filtered) return true;
      const value = Date.parse(time);
      return Number.isFinite(value) && value >= from && value < to;
    };

    const checked = new Map();
    const callCheck = (checker, text, loc) => {
      const result = checker({ text, locale: loc });
      if (isThenable(result)) {
        absorb(result);
        return false;
      }
      return result === false;
    };
    const clear = (text, loc) => {
      if (!clean(text)) return true;
      const key = JSON.stringify([loc, text]);
      if (!checked.has(key)) {
        let ok = false;
        try {
          ok =
            callCheck(isInnerMirrorCrisis, text, loc) &&
            (!extraChecker || callCheck(extraChecker, text, loc));
        } catch {
          ok = false;
        }
        checked.set(key, ok);
      }
      return checked.get(key) === true;
    };

    const safeRow = (row, fields) => {
      if (flaggedCrisis(row)) return false;
      const locales = new Set([locale]);
      if (clean(row.locale)) locales.add(normalizeLocale(row.locale));
      for (const field of fields) {
        const value = row[field];
        if (typeof value !== 'string') continue;
        for (const loc of locales) {
          if (!clear(value, loc)) return false;
        }
      }
      return true;
    };

    const moments = [];
    const observations = [];
    // The UI removes every entry with a matching id, so keep ids unique.
    const seen = new Set();

    for (const m of data.moments ?? []) {
      try {
        if (!isRecord(m) || !activelySaved(m)) continue;
        const id = readId(m);
        if (!id || seen.has(id)) continue;
        const pattern = isPattern(m);
        if (pattern && (!patternAllowed(m, optedIn) || !confirmedObservation({
          ...m,
          status: m.status === 'saved' ? 'confirmed' : m.status
        }))) continue;
        const text =
          clean(m.text) ||
          clean(m.momentText) ||
          clean(m.quote) ||
          (pattern ? clean(m.observationText) : '');
        if (!text) continue;

        const savedAt =
          timeValue(m.savedAt) ||
          timeValue(m.at) ||
          (pattern ? timeValue(m.confirmedAt) : '');
        let safe = safeRow(m, [...MOMENT_CONTENT, ...ATTACHED_CONTEXT, 'id', 'capabilityId', 'savedAt', 'at', 'confirmedAt']);
        if (safe && Array.isArray(m.evidence)) {
          safe = m.evidence.every((q) => {
            if (typeof q === 'string') return safeRow({ text: q, locale: m.locale }, ['text']);
            if (isRecord(q)) return safeRow({ ...q, locale: m.locale }, ['text']);
            return true;
          });
        }
        if (!safe || !inPeriod(savedAt)) continue;

        const row = { id, kind: 'moment', text, userSaved: true, userConfirmed: true };
        if (savedAt) row.savedAt = savedAt;
        if (clean(m.capabilityId)) row.capabilityId = m.capabilityId;
        moments.push(row);
        seen.add(id);
      } catch {
        // A malformed entry is excluded; other entries may still be shown.
      }
    }

    if (optedIn) {
      for (const o of data.observations ?? []) {
        try {
          if (!isRecord(o) || !patternAllowed(o, optedIn) || !confirmedObservation(o)) continue;
          const id = readId(o);
          if (!id || seen.has(id)) continue;
          const text = clean(o.observationText) || clean(o.text);
          if (!text) continue;
          if (o.evidence !== undefined && !Array.isArray(o.evidence)) continue;

          let safe = safeRow(o, ['observationText', 'text', ...ATTACHED_CONTEXT, 'id', 'capabilityId']);
          const evidence = [];
          for (const q of o.evidence ?? []) {
            const quote = typeof q === 'string' ? clean(q) : isRecord(q) ? clean(q.text) : '';
            if (isRecord(q)) {
              if (!safeRow({ ...q, locale: o.locale }, ['text', 'source', 'at'])) safe = false;
            } else if (typeof q === 'string') {
              if (!safeRow({ text: q, locale: o.locale }, ['text'])) safe = false;
            }
            if (quote) evidence.push(quote);
          }
          const time = timeValue(o.confirmedAt) || timeValue(o.createdAt);
          if (!safe || !inPeriod(time)) continue;

          const row = {
            id,
            kind: 'observation',
            observationText: text,
            status: 'confirmed',
            confirmed: true,
            evidence
          };
          if (clean(o.capabilityId)) row.capabilityId = o.capabilityId;
          if (o.corrected === true) row.corrected = true;
          observations.push(row);
          seen.add(id);
        } catch {
          // Exclude only the malformed entry.
        }
      }
    }

    const out = { moments, observations, optInEnabled: optedIn };
    if (clean(opts.locale)) out.locale = locale;
    if (clean(opts.periodLabel)) out.periodLabel = opts.periodLabel.trim();
    return out;
  } catch {
    return emptyInput();
  }
}

/**
 * Async variant for callers whose injected adapter returns a Promise.
 * @param {{ read: () => unknown } | null | undefined} adapter
 * @param {Parameters<typeof buildReflectionLookbackInput>[1]} [options]
 */
export async function loadReflectionLookbackInput(adapter, options = {}) {
  try {
    if (!adapter || typeof adapter.read !== 'function') return emptyInput();
    const data = await adapter.read();
    return buildReflectionLookbackInput({ read: () => data }, options);
  } catch {
    return emptyInput();
  }
}
