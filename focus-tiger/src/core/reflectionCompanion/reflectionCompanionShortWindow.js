/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 #2 Notice Your Progress — short-window comparison of the user's own
 * words (default 0.5h–72h), complementing the 14–30 day pairing in T145-K1.
 *
 * Quotes are kept verbatim with their original timestamps. A comparison is
 * only produced when an earlier and a later real quote share one theme
 * (one of the five T145 capabilities, or a shared stress / pressure cue).
 * Without real evidence it returns null. No scores, no ratings.
 */

import {
  INNER_CAPABILITY_IDS,
  getInnerCapability
} from '../innerCapability/innerCapabilityCatalog.js';
import { matchInnerCapabilityThemes } from '../innerCapability/innerCapabilityThemes.js';
import { checkReflectionCompanionCrisis } from './reflectionCompanionCrisisGuard.js';
import {
  normalizeReflectionCompanionLocale,
  reflectionCompanionCopy
} from './reflectionCompanionCopy.js';

export const REFLECTION_COMPANION_SHORT_WINDOW_MIN_HOURS = 0.5;
export const REFLECTION_COMPANION_SHORT_WINDOW_MAX_HOURS = 72;

const STRESS_CUES = Object.freeze([
  'stress', 'stressed', 'overwhelm', 'pressure', 'tense', 'worried', 'anxious', 'deadline',
  '压力', '紧张', '焦虑', '担心', '烦躁', '忙不过来',
  'ストレス', 'プレッシャー', '緊張', '不安', '焦'
]);

const HOUR_MS = 60 * 60 * 1000;

function parseTime(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value.trim());
  return Number.isFinite(ms) ? ms : null;
}

function themesOf(text) {
  const themes = matchInnerCapabilityThemes(text);
  const lower = text.toLowerCase();
  if (STRESS_CUES.some((cue) => lower.includes(cue.toLowerCase()))) themes.push('stress');
  return themes;
}

function clampWindow(minHours, maxHours) {
  let min = Number.isFinite(minHours) ? minHours : REFLECTION_COMPANION_SHORT_WINDOW_MIN_HOURS;
  let max = Number.isFinite(maxHours) ? maxHours : REFLECTION_COMPANION_SHORT_WINDOW_MAX_HOURS;
  min = Math.max(0, min);
  max = Math.max(min, max);
  return { min, max };
}

/**
 * @param {Array<{ text?: string, at?: string | number, source?: string }>} quotes
 * @param {{ minHours?: number, maxHours?: number, locale?: string, capabilityId?: string, crisisChecker?: Function }} [opts]
 * @returns {null | { ok: false, blocked: true, reason: string } | object}
 */
export function findShortWindowProgress(quotes, opts = {}) {
  const locale = normalizeReflectionCompanionLocale(opts.locale);
  const list = Array.isArray(quotes) ? quotes : [];

  const gate = checkReflectionCompanionCrisis(list, { locale, crisisChecker: opts.crisisChecker });
  if (!gate.ok) return gate;

  const rows = [];
  for (const q of list) {
    if (!q || typeof q !== 'object') continue;
    const text = typeof q.text === 'string' ? q.text : '';
    const atMs = parseTime(q.at);
    if (!text.trim() || atMs == null) continue;
    rows.push({ text, at: q.at, atMs, source: typeof q.source === 'string' ? q.source : undefined, themes: themesOf(text) });
  }
  if (rows.length < 2) return null;
  rows.sort((a, b) => a.atMs - b.atMs);

  const { min, max } = clampWindow(opts.minHours, opts.maxHours);
  const wanted = typeof opts.capabilityId === 'string' ? opts.capabilityId : null;

  for (let li = rows.length - 1; li >= 1; li -= 1) {
    const later = rows[li];
    for (let ei = li - 1; ei >= 0; ei -= 1) {
      const earlier = rows[ei];
      const hours = (later.atMs - earlier.atMs) / HOUR_MS;
      if (hours < min || hours > max) continue;
      const shared = earlier.themes.filter((t) => later.themes.includes(t));
      if (!shared.length) continue;
      if (wanted && !shared.includes(wanted)) continue;
      const capabilityId = INNER_CAPABILITY_IDS.find((id) => shared.includes(id)) || null;
      const capability = capabilityId ? getInnerCapability(capabilityId) : null;
      const quote = (row) => {
        const out = { text: row.text, at: row.at };
        if (row.source) out.source = row.source;
        return out;
      };
      return {
        ok: true,
        kind: 'short_window_progress',
        theme: shared[0],
        capabilityId,
        capabilityName: capability ? capability.name : null,
        earlier: quote(earlier),
        later: quote(later),
        spanHours: Math.round(hours * 100) / 100,
        windowHours: { min, max },
        observation: reflectionCompanionCopy('REFLECTION_COMPANION_PROGRESS_TEMPLATE', locale, {
          earlier: earlier.text,
          later: later.text
        }),
        closingLine: reflectionCompanionCopy('REFLECTION_COMPANION_NOTICE_PROGRESS_LINE', locale),
        locale
      };
    }
  }
  return null;
}
