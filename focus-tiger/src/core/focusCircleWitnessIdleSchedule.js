/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle circle witness observer — mirrors presence idle schedule.
 */

import {
  FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS,
  startFocusCircleWitnessIdleObserverPeek,
  stopFocusCircleWitnessIdleObserverPeek
} from './focusCircleWitness.js';

/**
 * @param {string} sessionState
 * @returns {boolean}
 */
export function shouldScheduleFocusCircleWitnessPeekForSessionState(
  sessionState
) {
  return sessionState === 'IDLE';
}

/**
 * @param {string} sessionState
 * @param {object} [opts]
 * @returns {boolean}
 */
export function syncFocusCircleWitnessIdleObserverPeek(sessionState, opts = {}) {
  if (!shouldScheduleFocusCircleWitnessPeekForSessionState(sessionState)) {
    stopFocusCircleWitnessIdleObserverPeek();
    return false;
  }
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const delayMs =
    typeof safeOpts.delayMs === 'number' &&
    Number.isFinite(safeOpts.delayMs) &&
    safeOpts.delayMs >= 0
      ? safeOpts.delayMs
      : FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS;
  startFocusCircleWitnessIdleObserverPeek({
    ...safeOpts,
    storage: safeOpts.storage ?? null,
    delayMs
  });
  return true;
}
