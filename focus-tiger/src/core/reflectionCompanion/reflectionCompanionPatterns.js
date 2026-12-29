/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 #3 Gentle Pattern Recognition — explicit opt-in plus a three-part
 * contract:
 *   1. evidence: at least two real, non-crisis quotes from the user, verbatim
 *      with their time;
 *   2. a tentative observation ("I wonder... Does that feel familiar?" and
 *      equally restrained JA / ZH wording), never diagnostic;
 *   3. an explicit user action: confirm / correct / decline / delete.
 *
 * While opt-in is off nothing is generated, cached or stored, so local chat
 * history never silently becomes a lasting profile. Only a confirmed (or
 * user-corrected) observation is kept as a record.
 */

import { isInnerCapabilityId } from '../innerCapability/innerCapabilityCatalog.js';
import { checkReflectionCompanionCrisis } from './reflectionCompanionCrisisGuard.js';
import {
  normalizeReflectionCompanionLocale,
  reflectionCompanionCopy
} from './reflectionCompanionCopy.js';
import {
  reflectionCompanionOutputHasCheapPraise,
  reflectionCompanionOutputHasDiagnosis,
  reflectionCompanionOutputHasLectureOrScore
} from './reflectionCompanionOutputQuality.js';
import {
  readReflectionCompanionState,
  writeReflectionCompanionState
} from './reflectionCompanionStore.js';

export const REFLECTION_COMPANION_MIN_PATTERN_EVIDENCE = 2;

function isoNow(now) {
  if (now instanceof Date && Number.isFinite(now.getTime())) return now.toISOString();
  if (typeof now === 'string' && now) return now;
  if (typeof now === 'number' && Number.isFinite(now)) return new Date(now).toISOString();
  return new Date().toISOString();
}

function normalizeEvidence(list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const text = typeof raw.text === 'string' ? raw.text.trim() : '';
    if (!text || raw.at == null || raw.at === '') continue;
    const quote = { text, at: raw.at };
    if (typeof raw.source === 'string' && raw.source) quote.source = raw.source;
    out.push(quote);
  }
  return out;
}

export function getPatternOptIn(adapter) {
  return readReflectionCompanionState(adapter).optInEnabled;
}

/**
 * Turn pattern noticing on or off. Turning it off stops new observations and,
 * with `clearDrafts: true`, drops pending (unconfirmed) candidates.
 */
export function setPatternOptIn(adapter, enabled, opts = {}) {
  const state = readReflectionCompanionState(adapter);
  state.optInEnabled = enabled === true;
  if (!state.optInEnabled && opts.clearDrafts === true) {
    state.observations = state.observations.filter((row) => row.status !== 'pending');
  }
  writeReflectionCompanionState(adapter, state);
  return { ok: true, optInEnabled: state.optInEnabled, pendingCount: state.observations.filter((r) => r.status === 'pending').length };
}

/**
 * Propose a tentative pattern observation. Stored only as a pending candidate
 * the user must act on; never confirmed automatically.
 *
 * @param {object} adapter
 * @param {{ evidence?: Array<{ text: string, at: string | number }>, locale?: string, capabilityId?: string, observationText?: string }} [input]
 * @param {{ now?: Date | string | number, crisisChecker?: Function }} [opts]
 */
export function proposePatternObservation(adapter, input = {}, opts = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const locale = normalizeReflectionCompanionLocale(src.locale);
  const state = readReflectionCompanionState(adapter);
  if (!state.optInEnabled) {
    return { ok: false, blocked: false, reason: 'opt_in_disabled', stored: false };
  }

  const rawEvidence = Array.isArray(src.evidence) ? src.evidence : [];
  const gate = checkReflectionCompanionCrisis(
    [...rawEvidence, typeof src.observationText === 'string' ? src.observationText : ''],
    { locale, crisisChecker: opts.crisisChecker }
  );
  if (!gate.ok) return { ...gate, stored: false };

  const evidence = normalizeEvidence(rawEvidence);
  if (evidence.length < REFLECTION_COMPANION_MIN_PATTERN_EVIDENCE) {
    return { ok: false, blocked: false, reason: 'insufficient_evidence', stored: false };
  }

  const earlier = evidence[0];
  const later = evidence[evidence.length - 1];
  let observationText = reflectionCompanionCopy('REFLECTION_COMPANION_PATTERN_TEMPLATE', locale, {
    earlier: earlier.text,
    later: later.text
  });
  if (typeof src.observationText === 'string' && src.observationText.trim()) {
    const custom = src.observationText.trim();
    if (
      reflectionCompanionOutputHasDiagnosis(custom) ||
      reflectionCompanionOutputHasCheapPraise(custom) ||
      reflectionCompanionOutputHasLectureOrScore(custom)
    ) {
      return { ok: false, blocked: false, reason: 'observation_rejected', stored: false };
    }
    observationText = custom;
  }

  const id = `rc-pattern-${state.nextSeq}`;
  const row = {
    id,
    status: 'pending',
    observationText,
    evidence,
    locale,
    capabilityId: isInnerCapabilityId(src.capabilityId) ? src.capabilityId : null,
    createdAt: isoNow(opts.now),
    corrected: false
  };
  state.nextSeq += 1;
  state.observations.push(row);
  writeReflectionCompanionState(adapter, state);
  return { ok: true, stored: true, observation: { ...row } };
}

function findRow(state, id) {
  return state.observations.find((row) => row.id === id) || null;
}

/** User explicitly confirms. Only now does the observation become a record. */
export function confirmPatternObservation(adapter, id, opts = {}) {
  const state = readReflectionCompanionState(adapter);
  if (!state.optInEnabled) return { ok: false, reason: 'opt_in_disabled' };
  const row = findRow(state, id);
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.status === 'confirmed') return { ok: true, observation: { ...row }, alreadyConfirmed: true };
  row.status = 'confirmed';
  row.confirmedAt = isoNow(opts.now);
  writeReflectionCompanionState(adapter, state);
  return {
    ok: true,
    observation: { ...row },
    savePrompt: reflectionCompanionCopy('REFLECTION_COMPANION_SAVE_MOMENT_PROMPT', row.locale)
  };
}

/** User rewrites the observation in their own words. Crisis text is refused. */
export function correctPatternObservation(adapter, id, correctedText, opts = {}) {
  const state = readReflectionCompanionState(adapter);
  if (!state.optInEnabled) return { ok: false, reason: 'opt_in_disabled' };
  const row = findRow(state, id);
  if (!row) return { ok: false, reason: 'not_found' };
  const text = typeof correctedText === 'string' ? correctedText.trim() : '';
  if (!text) return { ok: false, reason: 'empty_correction' };
  const gate = checkReflectionCompanionCrisis([text, ...row.evidence], {
    locale: row.locale,
    crisisChecker: opts.crisisChecker
  });
  if (!gate.ok) return gate;
  row.observationText = text;
  row.corrected = true;
  writeReflectionCompanionState(adapter, state);
  return { ok: true, observation: { ...row } };
}

/** User declines: the candidate is dropped and never archived. */
export function declinePatternObservation(adapter, id) {
  const state = readReflectionCompanionState(adapter);
  const before = state.observations.length;
  state.observations = state.observations.filter((row) => !(row.id === id && row.status === 'pending'));
  const removed = state.observations.length !== before;
  if (removed) writeReflectionCompanionState(adapter, state);
  return { ok: removed, removed, reason: removed ? undefined : 'not_found' };
}

/** Delete one observation, pending or confirmed. */
export function deletePatternObservation(adapter, id) {
  const state = readReflectionCompanionState(adapter);
  const before = state.observations.length;
  state.observations = state.observations.filter((row) => row.id !== id);
  const removed = state.observations.length !== before;
  if (removed) writeReflectionCompanionState(adapter, state);
  return { ok: removed, removed };
}

/** Delete every observation (pending and confirmed). Opt-in flag is kept. */
export function clearAllObservations(adapter) {
  const state = readReflectionCompanionState(adapter);
  const count = state.observations.length;
  state.observations = [];
  writeReflectionCompanionState(adapter, state);
  return { ok: true, removed: count };
}

export function listPatternObservations(adapter, opts = {}) {
  const rows = readReflectionCompanionState(adapter).observations;
  const status = opts.status;
  return rows.filter((row) => !status || row.status === status).map((row) => ({ ...row }));
}

/**
 * Structured payload for T155-K2 → Reflection Collection (T153 / T145 / T147)
 * and the T136 periodic review. Only confirmed observations export.
 */
export function exportReflectionMomentPayload(adapter, id) {
  const row = readReflectionCompanionState(adapter).observations.find((r) => r.id === id);
  if (!row || row.status !== 'confirmed') return null;
  return {
    kind: 'reflection_moment',
    origin: 'reflection_companion_pattern',
    id: row.id,
    observationText: row.observationText,
    corrected: row.corrected === true,
    evidence: row.evidence.map((q) => ({ ...q })),
    capabilityId: row.capabilityId,
    locale: row.locale,
    confirmedAt: row.confirmedAt ?? null,
    userConfirmed: true
  };
}

export function listReflectionMomentPayloads(adapter) {
  return readReflectionCompanionState(adapter)
    .observations.filter((row) => row.status === 'confirmed')
    .map((row) => exportReflectionMomentPayload(adapter, row.id));
}
