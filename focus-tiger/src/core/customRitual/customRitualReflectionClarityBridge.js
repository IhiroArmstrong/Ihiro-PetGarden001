/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  normalizeClarityMomentText,
  saveClarityMoment
} from '../clarityMoments/clarityMomentsStore.js';

/**
 * Infer a Clarity Moment practiceType ('breathing' | 'sit' | 'grounding')
 * from a custom ritual's steps. Defaults to 'sit' so every ritual maps cleanly.
 *
 * @param {{ steps?: ReadonlyArray<{ kind?: string }> } | null | undefined} ritual
 * @returns {'breathing' | 'sit' | 'grounding'}
 */
export function inferClarityPracticeTypeForRitual(ritual) {
  const steps = Array.isArray(ritual?.steps) ? ritual.steps : [];
  let hasSilence = false;
  let hasGrounding = false;
  let hasBreath = false;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    if (step.kind === 'silence') hasSilence = true;
    else if (step.kind === 'grounding') hasGrounding = true;
    else if (step.kind === 'breath') hasBreath = true;
  }
  if (hasGrounding && !hasSilence) return 'grounding';
  if (hasBreath && !hasSilence && !hasGrounding) return 'breathing';
  return 'sit';
}

/**
 * T152-K2: Write a non-empty, non-crisis closing reflection from a custom
 * ritual into T146-K1 Clarity Moments.
 *
 * Guarantees:
 * - Skipped or blank reflections never write and never throw.
 * - Reuses isInnerMirrorCrisis fail-closed (any match or error blocks writes).
 * - Storage failures degrade quietly without blocking ritual completion/credit.
 *
 * @param {{
 *   text?: unknown,
 *   skipped?: boolean,
 *   completedAt?: string | number | Date,
 *   ritualId?: string
 * } | null | undefined} payload
 * @param {{
 *   ritual?: { steps?: ReadonlyArray<{ kind?: string }> } | null,
 *   storage?: Storage | null,
 *   locale?: string,
 *   crisisCheck?: (opts: { text: string, locale?: string }) => boolean
 * }} [opts]
 * @returns {{ saved: boolean, reason?: 'skipped' | 'empty' | 'crisis' | 'storage-unavailable' | 'error', moment?: object }}
 */
export function recordCustomRitualReflectionToClarityMoments(payload, opts = {}) {
  try {
    if (!payload || typeof payload !== 'object' || payload.skipped === true) {
      return { saved: false, reason: 'skipped' };
    }
    const text = normalizeClarityMomentText(payload.text);
    if (!text) {
      return { saved: false, reason: 'empty' };
    }
    const locale = typeof opts.locale === 'string' && opts.locale ? opts.locale : 'en';
    const checkCrisis =
      typeof opts.crisisCheck === 'function' ? opts.crisisCheck : isInnerMirrorCrisis;
    let crisis = true;
    try {
      crisis = Boolean(checkCrisis({ text, locale }));
    } catch {
      crisis = true;
    }
    if (crisis) {
      return { saved: false, reason: 'crisis' };
    }
    const practiceType = inferClarityPracticeTypeForRitual(opts.ritual);
    const result = saveClarityMoment(
      {
        practiceType,
        afterText: text,
        createdAt: payload.completedAt
      },
      {
        storage: opts.storage,
        locale
      }
    );
    if (!result?.ok) {
      return {
        saved: false,
        reason: result?.reason === 'crisis' ? 'crisis' : 'storage-unavailable'
      };
    }
    return { saved: true, moment: result.moment };
  } catch {
    return { saved: false, reason: 'error' };
  }
}
