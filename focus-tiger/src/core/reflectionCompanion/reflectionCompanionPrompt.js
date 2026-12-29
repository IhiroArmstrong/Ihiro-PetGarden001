/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K1 #1 First Insight — prompt builder and output gate for the local
 * Gemma-4-E4B companion.
 *
 * The prompt is short and high signal: use only the user's own words, mirror
 * and ask tentatively, no diagnosis, no praise, no scores, 2–3 sentences.
 * The crisis gate runs before the prompt is built and again on model output.
 */

import { getInnerCapability, isInnerCapabilityId } from '../innerCapability/innerCapabilityCatalog.js';
import { checkReflectionCompanionCrisis } from './reflectionCompanionCrisisGuard.js';
import {
  normalizeReflectionCompanionLocale,
  reflectionCompanionCopy
} from './reflectionCompanionCopy.js';
import {
  countReflectionCompanionSentences,
  reflectionCompanionOutputCitesEvidence,
  reflectionCompanionOutputHasCheapPraise,
  reflectionCompanionOutputHasDiagnosis,
  reflectionCompanionOutputHasLectureOrScore
} from './reflectionCompanionOutputQuality.js';

export const REFLECTION_COMPANION_MODES = Object.freeze([
  'first_insight',
  'notice_progress',
  'gentle_pattern'
]);

export const REFLECTION_COMPANION_TARGET_MODEL = 'Gemma-4-E4B';

const LANGUAGE_NAMES = Object.freeze({ en: 'English', ja: 'Japanese', zh: 'Chinese' });

function quoteText(q) {
  if (typeof q === 'string') return q.trim();
  if (q && typeof q === 'object' && typeof q.text === 'string') return q.text.trim();
  return '';
}

function quoteList(list) {
  return (Array.isArray(list) ? list : []).map(quoteText).filter(Boolean);
}

function clip(text, max = 240) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  return value.length > max ? value.slice(0, max) : value;
}

/**
 * @param {{
 *   mode?: string,
 *   userMessage?: string,
 *   recentQuotes?: Array<string | { text: string, at?: string }>,
 *   confirmedPatterns?: Array<string | { text?: string, observationText?: string }>,
 *   capabilityId?: string,
 *   locale?: string,
 *   crisisChecker?: Function
 * }} [input]
 */
export function buildReflectionCompanionPrompt(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const locale = normalizeReflectionCompanionLocale(src.locale);
  const mode = REFLECTION_COMPANION_MODES.includes(src.mode) ? src.mode : 'first_insight';
  const userMessage = typeof src.userMessage === 'string' ? src.userMessage.trim() : '';
  const recentQuotes = quoteList(src.recentQuotes);
  const confirmedPatterns = (Array.isArray(src.confirmedPatterns) ? src.confirmedPatterns : [])
    .map((p) => (typeof p === 'string' ? p.trim() : quoteText(p) || (p && typeof p.observationText === 'string' ? p.observationText.trim() : '')))
    .filter(Boolean);

  const gate = checkReflectionCompanionCrisis(
    [userMessage, ...recentQuotes, ...confirmedPatterns],
    { locale, crisisChecker: src.crisisChecker }
  );
  if (!gate.ok) return gate;

  if (!userMessage && recentQuotes.length === 0) {
    return { ok: false, blocked: false, reason: 'no_evidence' };
  }

  const capability = isInnerCapabilityId(src.capabilityId) ? getInnerCapability(src.capabilityId) : null;

  const system = [
    `You are Yin, a quiet companion in Samatia. Reply in ${LANGUAGE_NAMES[locale]}.`,
    'Use only the words the user actually wrote. Do not invent feelings, events or progress.',
    'Mirror their words briefly and ask one tentative question. Do not praise, flatter or lecture.',
    'Never use clinical or diagnostic labels, and never give scores, ranks or levels.',
    'Write 2 to 3 short, gentle sentences. No lists, no headings.'
  ].join('\n');

  const lines = [`Mode: ${mode}`, `User wrote: "${clip(userMessage)}"`];
  if (recentQuotes.length) {
    lines.push('Recent words from the user:');
    for (const q of recentQuotes.slice(0, 4)) lines.push(`- "${clip(q)}"`);
  }
  if (confirmedPatterns.length) {
    lines.push('Patterns the user already confirmed:');
    for (const p of confirmedPatterns.slice(0, 3)) lines.push(`- "${clip(p)}"`);
  }
  if (capability) lines.push(`Gentle theme (optional, never a score): ${capability.name}`);
  lines.push('Reply with 2 to 3 sentences that quote or closely reuse the user\'s own words.');

  return {
    ok: true,
    blocked: false,
    mode,
    locale,
    targetModel: REFLECTION_COMPANION_TARGET_MODEL,
    system,
    user: lines.join('\n'),
    evidenceQuotes: [userMessage, ...recentQuotes].filter(Boolean)
  };
}

function fallbackText(mode, evidence, locale) {
  if (mode === 'first_insight' || evidence.length < 2) {
    return reflectionCompanionCopy('REFLECTION_COMPANION_FIRST_INSIGHT_TEMPLATE', locale, {
      quote: evidence[evidence.length - 1] || evidence[0] || ''
    });
  }
  const key = mode === 'gentle_pattern'
    ? 'REFLECTION_COMPANION_PATTERN_TEMPLATE'
    : 'REFLECTION_COMPANION_PROGRESS_TEMPLATE';
  return reflectionCompanionCopy(key, locale, {
    earlier: evidence[0],
    later: evidence[evidence.length - 1]
  });
}

/**
 * Gate a local model reply. Crisis in any input or in the output blocks
 * silently. Unavailable / timeout / error / low-quality output falls back to
 * a restrained template built from the user's own words; with no evidence it
 * is skipped.
 *
 * @param {{
 *   rawText?: unknown,
 *   mode?: string,
 *   evidenceQuotes?: Array<string | { text: string }>,
 *   capabilityId?: string,
 *   locale?: string,
 *   unavailable?: boolean,
 *   timedOut?: boolean,
 *   error?: unknown,
 *   crisisChecker?: Function
 * }} [input]
 */
export function validateAndFallbackReflectionOutput(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const locale = normalizeReflectionCompanionLocale(src.locale);
  const mode = REFLECTION_COMPANION_MODES.includes(src.mode) ? src.mode : 'first_insight';
  const evidence = quoteList(src.evidenceQuotes);
  const raw = typeof src.rawText === 'string' ? src.rawText.replace(/\s+/g, ' ').trim() : '';

  const gate = checkReflectionCompanionCrisis([...evidence, raw], {
    locale,
    crisisChecker: src.crisisChecker
  });
  if (!gate.ok) return gate;

  const capabilityId = isInnerCapabilityId(src.capabilityId) ? src.capabilityId : null;
  const base = { ok: true, blocked: false, mode, locale, capabilityId, evidenceQuotes: evidence };

  if (evidence.length === 0) {
    return { ...base, source: 'skipped', text: '', reason: 'no_evidence' };
  }

  const modelMissing =
    src.unavailable === true || src.timedOut === true || Boolean(src.error) || !raw;

  let rejectReason = '';
  if (!modelMissing) {
    const sentences = countReflectionCompanionSentences(raw);
    if (reflectionCompanionOutputHasDiagnosis(raw)) rejectReason = 'diagnosis_wording';
    else if (reflectionCompanionOutputHasCheapPraise(raw)) rejectReason = 'cheap_praise';
    else if (reflectionCompanionOutputHasLectureOrScore(raw)) rejectReason = 'lecture_or_score';
    else if (sentences < 2 || sentences > 3) rejectReason = 'sentence_count';
    else if (!reflectionCompanionOutputCitesEvidence(raw, evidence)) rejectReason = 'no_evidence_cited';
  } else {
    rejectReason = src.timedOut === true ? 'model_timeout' : src.error ? 'model_error' : 'model_unavailable';
  }

  if (!rejectReason) {
    return { ...base, source: 'local_ai', text: raw };
  }
  return {
    ...base,
    source: 'template_fallback',
    text: fallbackText(mode, evidence, locale),
    reason: rejectReason
  };
}
