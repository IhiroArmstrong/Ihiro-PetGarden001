/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Queue #15 (UGC × Focus Circle): after a custom practice ends, decide whether
 * to offer the existing Focus Circle witness leave strip.
 *
 * Eligibility comes from the pure core `buildCustomRitualCircleWitnessPayload`
 * (completed, not left early, practiced ≥ 60 s, active circle membership) and
 * the existing client gate `shouldOfferWitnessLeaveAfterRise`. The phrase in
 * the probe payload is never posted: the user still picks a phrase in the
 * existing leave strip, which posts `witness_leave` exactly as after a timed
 * sit. Not in a circle, offline, or ineligible → silent no-op.
 */

import { buildCustomRitualCircleWitnessPayload } from '../core/customRitualCircleBridge.js';
import { shouldOfferWitnessLeaveAfterRise } from '../core/focusCircleWitness.js';
import { readFocusCircleMembership } from '../core/focusCircleMembership.js';
import { FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS } from '../core/focusCircleWitnessPhrases.js';

/**
 * @returns {Storage | null}
 */
function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   view?: { completed?: boolean, leftEarly?: boolean } | null,
 *   ritual?: object | null,
 *   elapsedSeconds?: number
 * } | null | undefined} info
 * @param {{
 *   storage?: Storage | null,
 *   leaveUI?: { scheduleLeaveOffer?: () => void } | null,
 *   search?: string,
 *   cloudBaseUrl?: string
 * }} [opts]
 * @returns {{ offered: boolean, reason: string | null, durationSeconds: number }}
 */
export function offerCustomRitualCircleWitnessLeave(info, opts = {}) {
  try {
    const src = info && typeof info === 'object' ? info : {};
    const storage = opts.storage !== undefined ? opts.storage : safeStorage();
    const membership = readFocusCircleMembership(storage);
    const built = buildCustomRitualCircleWitnessPayload({
      view: src.view,
      ritual: src.ritual,
      elapsedSeconds: src.elapsedSeconds,
      // Probe only: validates the payload shape; the real phrase is chosen later.
      phraseKey: FOCUS_CIRCLE_WITNESS_LEAVE_PHRASE_KEYS[0],
      membership: membership ?? undefined
    });
    if (!built.ok) {
      return { offered: false, reason: built.reason, durationSeconds: built.durationSeconds };
    }
    const gateOpts = { storage };
    if (typeof opts.search === 'string') gateOpts.search = opts.search;
    if (typeof opts.cloudBaseUrl === 'string') gateOpts.cloudBaseUrl = opts.cloudBaseUrl;
    if (!shouldOfferWitnessLeaveAfterRise(built.durationSeconds, gateOpts)) {
      return { offered: false, reason: 'disabled', durationSeconds: built.durationSeconds };
    }
    const leaveUI =
      opts.leaveUI !== undefined
        ? opts.leaveUI
        : globalThis.window?.__focusCircleWitnessLeave;
    if (!leaveUI || typeof leaveUI.scheduleLeaveOffer !== 'function') {
      return { offered: false, reason: 'no_leave_ui', durationSeconds: built.durationSeconds };
    }
    leaveUI.scheduleLeaveOffer();
    return { offered: true, reason: null, durationSeconds: built.durationSeconds };
  } catch {
    return { offered: false, reason: 'error', durationSeconds: 0 };
  }
}
