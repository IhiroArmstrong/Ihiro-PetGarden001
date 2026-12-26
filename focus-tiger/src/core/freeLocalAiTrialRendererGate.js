/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer-side read of the free-user first-3 local AI trial contract
 * (samatia.free-local-ai-trials.v1 = { used, optedIn }, limit 3).
 *
 * Thought Drop (Confide) and Reflection use this to decide whether a free
 * user who explicitly clicked "try local AI once" and still has trials left
 * may reach the Local AI generate path. It is read-only: it never writes the
 * counter, never opts the user in, and never touches the model bridge, so
 * merely opening a panel can never start the 4.22 GB download.
 *
 * The main process still makes the authoritative decision (opt-in, remaining
 * trials, model fully cached) and counts successful trial generations.
 *
 * Missing / corrupt storage reads as "not allowed" and never throws.
 */

import {
  FREE_LOCAL_AI_TRIAL_LIMIT,
  readFreeLocalAiTrialState
} from './freeLocalAiTrialCounter.js';

function getSafeLocalStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean} true only when the user explicitly opted in and used < 3
 */
export function freeLocalAiTrialRendererGenerateAllowed(
  storage = getSafeLocalStorage()
) {
  try {
    const state = readFreeLocalAiTrialState(storage);
    return state.optedIn === true && state.used < FREE_LOCAL_AI_TRIAL_LIMIT;
  } catch {
    return false;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean} true when the user explicitly opted in (trials may be used up)
 */
export function freeLocalAiTrialRendererOptedIn(
  storage = getSafeLocalStorage()
) {
  try {
    return readFreeLocalAiTrialState(storage).optedIn === true;
  } catch {
    return false;
  }
}
