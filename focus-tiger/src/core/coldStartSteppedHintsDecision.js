/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure decision for which Product Knife 2 hint (if any) should be visible for
 * a DOM snapshot. Kept DOM-free so unit tests can lock every trigger.
 */

import {
  CONTEXTUAL_HINTS,
  JUST_LOOKING_HINT_ID,
  canShowContextualHint,
  getLandingSequence,
  resolveLandingStep
} from './coldStartSteppedHintsState.js';

/**
 * @typedef {object} HintSnapshot
 * @property {boolean} orientationOpen
 * @property {boolean} focusing
 * @property {boolean} reflectionOpen
 * @property {boolean} returnedFromDistraction
 * @property {boolean} sessionEndedOnce
 * @property {number} completedPractices
 * @property {boolean} myPracticesOpen
 * @property {boolean} reminderPrefsOpen
 * @property {boolean} awakenOpen
 * @property {string | null} direction
 * @property {boolean} isDesktop
 */

/**
 * @param {ReturnType<import('./coldStartSteppedHintsState.js').createSteppedHintsStore>} store
 * @param {HintSnapshot} snap
 * @param {{ closedThisPage?: Set<string> }} [opts]
 * @returns {null | { kind: string, id: string, copyKey: string, seqId?: string, stepIndex?: number, step?: { n: number, total: number } }}
 */
export function decideSteppedHint(store, snap, opts = {}) {
  if (!snap || snap.orientationOpen) return null;
  const ctx = { isDesktop: Boolean(snap.isDesktop) };
  const focusing = Boolean(snap.focusing);
  const idle = !focusing && !snap.reflectionOpen;

  const candidates = [];
  if (focusing) {
    if (snap.returnedFromDistraction) candidates.push('d1-distraction-return');
    candidates.push('d1-rise');
  }
  if (idle) {
    if (snap.myPracticesOpen) candidates.push('d2-my-practices');
    if (snap.reminderPrefsOpen || snap.sessionEndedOnce) candidates.push('d2-reminder');
    if (snap.sessionEndedOnce || (snap.completedPractices ?? 0) >= 1) {
      candidates.push('d1-continue-last');
    }
  }
  if (snap.awakenOpen) candidates.push('d3-awaken');
  if (ctx.isDesktop && snap.reflectionOpen) candidates.push('d4-reflection');

  for (const id of candidates) {
    if (canShowContextualHint(store, id, ctx)) {
      return { kind: 'contextual', id, copyKey: CONTEXTUAL_HINTS[id].copyKey };
    }
  }

  const dir = snap.direction ?? null;
  if (idle && dir === 'browse' && !store.isJustLookingSeen()) {
    return { kind: 'just-looking', id: JUST_LOOKING_HINT_ID, copyKey: 'CSSH_JUST_LOOKING' };
  }

  if (idle && dir && dir !== 'browse' && getLandingSequence(dir, ctx)) {
    const step = resolveLandingStep(store, dir, ctx);
    const closed = opts.closedThisPage;
    if (step && !(closed && closed.has(step.seqId + ':' + step.index))) {
      return {
        kind: 'landing',
        id: step.seqId,
        seqId: step.seqId,
        stepIndex: step.index,
        copyKey: step.copyKey,
        step: { n: step.index + 1, total: step.total }
      };
    }
  }
  return null;
}
