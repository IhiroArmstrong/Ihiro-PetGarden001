/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K1 — Inner Capability candidates and explicit user confirmation.
 *
 * A candidate is a pure computation: an earlier line and a later line the user
 * wrote 14–30 days apart, both touching the same capability, shown side by
 * side. Computing candidates never writes anything.
 *
 * A timeline moment exists only after the user explicitly confirms:
 *   (a) a 14–30 day pair of their own lines, or
 *   (b) a self-check they started themselves.
 * Practice counts, days, streaks and minutes never create a candidate or a
 * moment, even when passed in.
 *
 * Cooldown: after a prompt is shown, confirmed or dismissed, neither the same
 * capability nor any other capability is prompted again until the cooldown
 * (default 14 days, configurable 7–14) has passed.
 */

import { INNER_CAPABILITY_IDS, isInnerCapabilityId } from './innerCapabilityCatalog.js';
import {
  collectInnerCapabilityLines,
  innerCapabilityDaySpan,
  isInnerCapabilityCrisisText,
  parseInnerCapabilityTime
} from './innerCapabilitySources.js';
import { matchInnerCapabilityThemes } from './innerCapabilityThemes.js';
import {
  readInnerCapabilityState,
  writeInnerCapabilityState
} from './innerCapabilityStore.js';

export const INNER_CAPABILITY_PAIR_MIN_DAYS = 14;
export const INNER_CAPABILITY_PAIR_MAX_DAYS = 30;
export const INNER_CAPABILITY_COOLDOWN_DEFAULT_DAYS = 14;
export const INNER_CAPABILITY_COOLDOWN_MIN_DAYS = 7;
export const INNER_CAPABILITY_COOLDOWN_MAX_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

function resolveNowMs(now) {
  const t = parseInnerCapabilityTime(now);
  return t == null ? Date.now() : t;
}

function clampInt(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Pair window, defaults [14, 30]. Caller values are clamped into [14, 30].
 */
export function resolveInnerCapabilityPairWindow(opts = {}) {
  let minDays = clampInt(opts.minDays, INNER_CAPABILITY_PAIR_MIN_DAYS, 14, 30);
  let maxDays = clampInt(opts.maxDays, INNER_CAPABILITY_PAIR_MAX_DAYS, 14, 30);
  if (minDays > maxDays) [minDays, maxDays] = [maxDays, minDays];
  return { minDays, maxDays };
}

/**
 * Cooldown days, default 14, never below 7 and never above 14.
 */
export function resolveInnerCapabilityCooldownDays(value) {
  return clampInt(
    value,
    INNER_CAPABILITY_COOLDOWN_DEFAULT_DAYS,
    INNER_CAPABILITY_COOLDOWN_MIN_DAYS,
    INNER_CAPABILITY_COOLDOWN_MAX_DAYS
  );
}

function quoteOf(line) {
  return { text: line.text, at: line.at, source: line.source, ref: line.ref };
}

export function innerCapabilityPairId(capabilityId, earlier, recent) {
  return `pair:${capabilityId}:${earlier.ref || earlier.at}:${recent.ref || recent.at}`;
}

/**
 * All valid pairs per capability, ignoring cooldown. Pure.
 * For each capability: the latest themed line is "recent"; "earlier" is the
 * earliest themed line whose calendar-day span to recent is within the window.
 */
export function buildInnerCapabilityPairs(lines, opts = {}) {
  const { minDays, maxDays } = resolveInnerCapabilityPairWindow(opts);
  const pairs = [];
  for (const capabilityId of INNER_CAPABILITY_IDS) {
    const themed = lines
      .filter((line) => matchInnerCapabilityThemes(line.text).includes(capabilityId))
      .sort((a, b) => a.atMs - b.atMs);
    if (themed.length < 2) continue;
    const recent = themed[themed.length - 1];
    let earlier = null;
    let span = 0;
    for (const line of themed) {
      if (line === recent) continue;
      const days = innerCapabilityDaySpan(line.atMs, recent.atMs);
      if (days >= minDays && days <= maxDays) {
        earlier = line;
        span = days;
        break;
      }
    }
    if (!earlier) continue;
    const e = quoteOf(earlier);
    const r = quoteOf(recent);
    pairs.push({
      id: innerCapabilityPairId(capabilityId, e, r),
      kind: 'paired_quotes',
      capabilityId,
      earlier: e,
      recent: r,
      spanDays: span
    });
  }
  return pairs;
}

function cooldownActive(clockAt, nowMs, cooldownDays) {
  const t = parseInnerCapabilityTime(clockAt);
  if (t == null) return false;
  if (t > nowMs) return true;
  return nowMs - t < cooldownDays * DAY_MS;
}

/**
 * Evaluate candidates. Pure: reads sources and the cooldown clock, writes nothing.
 *
 * @param {unknown} [storage]
 * @param {{ now?: string | number | Date, minDays?: number, maxDays?: number, cooldownDays?: number, locale?: string, capabilityId?: string, readers?: object, lines?: object[] }} [opts]
 * @returns {{ candidates: object[], suppressedByCooldown: boolean, excludedCrisisCount: number }}
 */
export function evaluateInnerCapabilityCandidates(storage, opts = {}) {
  const nowMs = resolveNowMs(opts.now);
  const cooldownDays = resolveInnerCapabilityCooldownDays(opts.cooldownDays);
  const collected = Array.isArray(opts.lines)
    ? { lines: opts.lines, excludedCrisisCount: 0 }
    : collectInnerCapabilityLines(storage, opts);
  const lines = collected.lines.filter((line) => line.atMs <= nowMs + DAY_MS);
  const pairs = buildInnerCapabilityPairs(lines, opts).filter(
    (pair) => !isInnerCapabilityId(opts.capabilityId) || pair.capabilityId === opts.capabilityId
  );
  const clock = readInnerCapabilityState(storage).cooldown;
  const globalCooling = cooldownActive(clock.lastGlobalAt, nowMs, cooldownDays);
  const candidates = globalCooling
    ? []
    : pairs.filter((pair) => !cooldownActive(clock.byCapability[pair.capabilityId], nowMs, cooldownDays));
  return {
    candidates,
    suppressedByCooldown: pairs.length > 0 && candidates.length < pairs.length,
    excludedCrisisCount: collected.excludedCrisisCount
  };
}

/**
 * The single next candidate (catalog order), or null. Pure.
 */
export function getInnerCapabilityCandidate(storage, opts = {}) {
  return evaluateInnerCapabilityCandidates(storage, opts).candidates[0] ?? null;
}

function touchCooldown(state, capabilityId, atIso) {
  const cooldown = {
    lastGlobalAt: atIso,
    byCapability: { ...state.cooldown.byCapability }
  };
  if (isInnerCapabilityId(capabilityId)) cooldown.byCapability[capabilityId] = atIso;
  return cooldown;
}

function nowIso(now) {
  return new Date(resolveNowMs(now)).toISOString();
}

function newId(nowMs) {
  return `ic-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Record that a candidate prompt was shown. Starts the cooldown. Writes no moment.
 */
export function noteInnerCapabilityPromptShown(storage, opts = {}) {
  const state = readInnerCapabilityState(storage);
  const at = nowIso(opts.now);
  return writeInnerCapabilityState(storage, {
    ...state,
    cooldown: touchCooldown(state, opts.capabilityId, at)
  });
}

/**
 * User chose "not now" / skip. Starts the cooldown, writes no timeline moment.
 */
export function dismissInnerCapabilityCandidate(storage, opts = {}) {
  const state = readInnerCapabilityState(storage);
  const at = nowIso(opts.now);
  const written = writeInnerCapabilityState(storage, {
    ...state,
    cooldown: touchCooldown(state, opts.capabilityId, at)
  });
  return { ...written, recorded: false };
}

function sameQuote(a, b) {
  if (!a || !b) return false;
  if (a.ref && b.ref) return a.ref === b.ref;
  return a.text === b.text && a.at === b.at;
}

/**
 * Explicit user confirmation. The only path that writes a timeline moment.
 *
 * Paired: `{ origin: 'paired_quotes', capabilityId, confirmed: true, candidateId? , earlier?, recent? }`
 *   The pair is re-derived from the stores; a caller-supplied pair that does
 *   not match a currently valid pair is rejected.
 * Self-check: `{ origin: 'self_check', capabilityId, confirmed: true, userInitiated: true, text? }`
 *   `text` is optional; when present it must be the user's own words and not a crisis line.
 *
 * `confirmed` must be exactly true. Numeric stats alone are never enough.
 */
export function confirmInnerCapabilityMoment(storage, input = {}, opts = {}) {
  const src = input && typeof input === 'object' ? input : {};
  if (src.confirmed !== true) return { ok: false, reason: 'not-confirmed' };
  if (!isInnerCapabilityId(src.capabilityId)) return { ok: false, reason: 'unknown-capability' };
  const nowMs = resolveNowMs(opts.now ?? src.now);
  const confirmedAt = new Date(nowMs).toISOString();
  const state = readInnerCapabilityState(storage);

  let moment;
  if (src.origin === 'paired_quotes') {
    const collected = collectInnerCapabilityLines(storage, opts);
    const pair = buildInnerCapabilityPairs(
      collected.lines.filter((line) => line.atMs <= nowMs + DAY_MS),
      opts
    ).find((row) => row.capabilityId === src.capabilityId);
    if (!pair) return { ok: false, reason: 'no-valid-pair' };
    if (typeof src.candidateId === 'string' && src.candidateId && src.candidateId !== pair.id) {
      return { ok: false, reason: 'pair-mismatch' };
    }
    if (src.earlier && !sameQuote(src.earlier, pair.earlier)) return { ok: false, reason: 'pair-mismatch' };
    if (src.recent && !sameQuote(src.recent, pair.recent)) return { ok: false, reason: 'pair-mismatch' };
    moment = {
      id: newId(nowMs),
      capabilityId: pair.capabilityId,
      confirmedAt,
      origin: 'paired_quotes',
      earlier: pair.earlier,
      recent: pair.recent
    };
  } else if (src.origin === 'self_check') {
    if (src.userInitiated !== true) return { ok: false, reason: 'not-user-initiated' };
    const text = typeof src.text === 'string' ? src.text.replace(/\s+/g, ' ').trim() : '';
    if (text && isInnerCapabilityCrisisText(text, opts)) return { ok: false, reason: 'crisis' };
    moment = {
      id: newId(nowMs),
      capabilityId: src.capabilityId,
      confirmedAt,
      origin: 'self_check'
    };
    if (text) moment.text = text;
  } else {
    return { ok: false, reason: 'unknown-origin' };
  }

  const written = writeInnerCapabilityState(storage, {
    ...state,
    timeline: [...state.timeline, moment],
    cooldown: touchCooldown(state, moment.capabilityId, confirmedAt)
  });
  if (!written.ok) return { ok: false, reason: written.reason, moment };
  const saved = written.state.timeline.find((row) => row.id === moment.id) || moment;
  return { ok: true, moment: saved };
}

export const recordConfirmedCapabilityMoment = confirmInnerCapabilityMoment;
