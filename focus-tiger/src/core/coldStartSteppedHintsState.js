/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure state machine + storage for Product Knife 2 (new-user orientation):
 * - Landing-surface stepped hints: finish one step, then gently hint the next.
 * - In-session / cross-day contextual hints (D1–D4), shown only when the real
 *   scenario happens, once each unless dismissed for good.
 * - "Just looking around" home one-liner, shown once.
 *
 * Storage is optional: null / throwing storage falls back to in-memory state
 * for this page, and never throws.
 */

import { getColdStartGoalSessionChoice } from './coldStartGoalGate.js';

export const COLD_START_STEPPED_HINTS_KEY = 'focus-tiger.cold-start-stepped-hints.v1';
export const COLD_START_GOAL_SESSION_CHOICE_KEY = 'focus-tiger.cold-start-goal-choice.v1';

/** Landing-surface stepped sequences, keyed by the orientation direction. */
export const STEPPED_LANDING_SEQUENCES = Object.freeze({
  'study-work': Object.freeze({
    id: 'landing-d1',
    desktopOnly: false,
    steps: Object.freeze(['CSSH_D1_LANDING_1', 'CSSH_D1_LANDING_2', 'CSSH_D1_LANDING_3'])
  }),
  breath: Object.freeze({
    id: 'landing-d2',
    desktopOnly: false,
    steps: Object.freeze(['CSSH_D2_LANDING_1', 'CSSH_D2_LANDING_2', 'CSSH_D2_LANDING_3'])
  }),
  mindfulness: Object.freeze({
    id: 'landing-d3',
    desktopOnly: false,
    steps: Object.freeze(['CSSH_D3_LANDING_1', 'CSSH_D3_LANDING_2', 'CSSH_D3_LANDING_3'])
  }),
  confide: Object.freeze({
    id: 'landing-d4',
    desktopOnly: true,
    steps: Object.freeze(['CSSH_D4_LANDING_1', 'CSSH_D4_LANDING_2', 'CSSH_D4_LANDING_3'])
  })
});

/** Contextual one-shot hints keyed by scenario id. */
export const CONTEXTUAL_HINTS = Object.freeze({
  'd1-rise': Object.freeze({ copyKey: 'CSSH_D1_RISE', desktopOnly: false }),
  'd1-distraction-return': Object.freeze({ copyKey: 'CSSH_D1_DISTRACTION_RETURN', desktopOnly: false }),
  'd1-continue-last': Object.freeze({ copyKey: 'CSSH_D1_CONTINUE_LAST', desktopOnly: false }),
  'd2-my-practices': Object.freeze({ copyKey: 'CSSH_D2_MY_PRACTICES', desktopOnly: false }),
  'd2-reminder': Object.freeze({ copyKey: 'CSSH_D2_REMINDER', desktopOnly: false }),
  'd3-awaken': Object.freeze({ copyKey: 'CSSH_D3_AWAKEN', desktopOnly: false }),
  'd4-reflection': Object.freeze({ copyKey: 'CSSH_D4_REFLECTION', desktopOnly: true })
});

export const JUST_LOOKING_HINT_ID = 'just-looking';

function emptyState() {
  return { muted: [], seen: [], progress: {}, justLookingSeen: false };
}

function normalize(raw) {
  const out = emptyState();
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw.muted)) out.muted = raw.muted.filter((x) => typeof x === 'string');
  if (Array.isArray(raw.seen)) out.seen = raw.seen.filter((x) => typeof x === 'string');
  if (raw.progress && typeof raw.progress === 'object') {
    for (const [k, v] of Object.entries(raw.progress)) {
      if (Number.isInteger(v) && v >= 0) out.progress[k] = v;
    }
  }
  out.justLookingSeen = raw.justLookingSeen === true;
  return out;
}

/**
 * @param {{ storage?: Storage | null }} [options]
 */
export function createSteppedHintsStore(options = {}) {
  const storage = options.storage ?? null;
  let memory = emptyState();

  function read() {
    if (!storage || typeof storage.getItem !== 'function') return normalize(memory);
    try {
      const raw = storage.getItem(COLD_START_STEPPED_HINTS_KEY);
      return raw ? normalize(JSON.parse(raw)) : emptyState();
    } catch {
      return normalize(memory);
    }
  }

  function write(next) {
    memory = normalize(next);
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(COLD_START_STEPPED_HINTS_KEY, JSON.stringify(memory));
    } catch {
      // keep memory copy
    }
  }

  function update(fn) {
    const s = read();
    fn(s);
    write(s);
    return s;
  }

  return {
    read,
    isMuted(id) {
      return read().muted.includes(id);
    },
    mute(id) {
      update((s) => {
        if (!s.muted.includes(id)) s.muted.push(id);
      });
    },
    hasSeen(id) {
      const s = read();
      return s.seen.includes(id) || s.muted.includes(id);
    },
    markSeen(id) {
      update((s) => {
        if (!s.seen.includes(id)) s.seen.push(id);
      });
    },
    getProgress(seqId) {
      return read().progress[seqId] ?? 0;
    },
    setProgress(seqId, index) {
      update((s) => {
        s.progress[seqId] = Math.max(0, index | 0);
      });
    },
    isJustLookingSeen() {
      return read().justLookingSeen === true;
    },
    markJustLookingSeen() {
      update((s) => {
        s.justLookingSeen = true;
      });
    }
  };
}

/**
 * Landing stepped sequence for a direction, or null.
 * @param {string | null | undefined} direction
 * @param {{ isDesktop?: boolean }} [ctx]
 */
export function getLandingSequence(direction, ctx = {}) {
  const seq = direction ? STEPPED_LANDING_SEQUENCES[direction] : null;
  if (!seq) return null;
  if (seq.desktopOnly && !ctx.isDesktop) return null;
  return seq;
}

/**
 * Decide the current landing step to hint.
 * @returns {{ seqId: string, index: number, total: number, copyKey: string } | null}
 */
export function resolveLandingStep(store, direction, ctx = {}) {
  const seq = getLandingSequence(direction, ctx);
  if (!seq) return null;
  if (store.isMuted(seq.id)) return null;
  const index = store.getProgress(seq.id);
  if (index >= seq.steps.length) return null;
  return { seqId: seq.id, index, total: seq.steps.length, copyKey: seq.steps[index] };
}

/**
 * Advance a landing sequence when its current step was completed.
 * Only advances when `stepIndex` equals the stored current step, so out-of-order
 * or repeated signals never skip ahead.
 * @returns {boolean} true when progress moved
 */
export function completeLandingStep(store, direction, stepIndex, ctx = {}) {
  const seq = getLandingSequence(direction, ctx);
  if (!seq) return false;
  const current = store.getProgress(seq.id);
  if (current !== stepIndex) return false;
  store.setProgress(seq.id, current + 1);
  return true;
}

/**
 * Whether a contextual hint may be shown now.
 */
export function canShowContextualHint(store, hintId, ctx = {}) {
  const def = CONTEXTUAL_HINTS[hintId];
  if (!def) return false;
  if (def.desktopOnly && !ctx.isDesktop) return false;
  return !store.hasSeen(hintId);
}

/**
 * Read the orientation direction. Session-only when `localStorage` is omitted
 * (legacy call shape). With `localStorage`, the persisted local choice wins and
 * a legacy session-only value is migrated into localStorage (see
 * getColdStartGoalSessionChoice).
 * @param {Storage | null | undefined} sessionStorage
 * @param {Storage | null | undefined} [localStorage]
 * @returns {string | null}
 */
export function readOrientationDirection(sessionStorage, localStorage) {
  if (localStorage && typeof localStorage.getItem === 'function') {
    return getColdStartGoalSessionChoice(sessionStorage, localStorage);
  }
  if (!sessionStorage || typeof sessionStorage.getItem !== 'function') return null;
  try {
    const raw = sessionStorage.getItem(COLD_START_GOAL_SESSION_CHOICE_KEY);
    return typeof raw === 'string' && raw ? raw : null;
  } catch {
    return null;
  }
}
