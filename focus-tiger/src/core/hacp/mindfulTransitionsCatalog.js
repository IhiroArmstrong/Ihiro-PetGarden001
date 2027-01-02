/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K1 · Mindful Transitions catalog & launcher.
 * Three zero-pressure, exit-anytime micro-transitions that reuse the existing
 * short breathing / sit engine.
 */

/**
 * @typedef {{
 *   id: 'before-focus' | 'between-tasks' | 'end-of-day',
 *   durationSeconds: number,
 *   durationMinutes: number,
 *   titleKey: string,
 *   detailKey: string
 * }} MindfulTransitionSpec
 */

/** @type {ReadonlyArray<MindfulTransitionSpec>} */
export const MINDFUL_TRANSITIONS = Object.freeze([
  Object.freeze({
    id: 'before-focus',
    durationSeconds: 120,
    durationMinutes: 2,
    titleKey: 'HACP_TRANSITION_BEFORE_FOCUS',
    detailKey: 'HACP_TRANSITION_BEFORE_FOCUS_DETAIL'
  }),
  Object.freeze({
    id: 'between-tasks',
    durationSeconds: 60,
    durationMinutes: 1,
    titleKey: 'HACP_TRANSITION_BETWEEN_TASKS',
    detailKey: 'HACP_TRANSITION_BETWEEN_TASKS_DETAIL'
  }),
  Object.freeze({
    id: 'end-of-day',
    durationSeconds: 180,
    durationMinutes: 3,
    titleKey: 'HACP_TRANSITION_END_OF_DAY',
    detailKey: 'HACP_TRANSITION_END_OF_DAY_DETAIL'
  })
]);

/**
 * @param {string} id
 * @returns {MindfulTransitionSpec | null}
 */
export function getMindfulTransitionById(id) {
  return MINDFUL_TRANSITIONS.find((item) => item.id === id) || null;
}

/**
 * Start a micro-transition using the existing short breathing/sit engine.
 * Zero pressure: skips pre-session friction and can be exited at any moment.
 *
 * @param {string} transitionId
 * @param {{
 *   win?: Window | typeof globalThis | null,
 *   onBeforeStart?: () => void,
 *   fallbackStartSit?: (spec: MindfulTransitionSpec) => boolean | void
 * }} [options]
 * @returns {{ ok: boolean, via: string, transition: MindfulTransitionSpec | null }}
 */
export function startMindfulTransition(transitionId, options = {}) {
  const transition = getMindfulTransitionById(transitionId);
  if (!transition) {
    return { ok: false, via: 'unknown', transition: null };
  }
  const win = options.win ?? (typeof globalThis !== 'undefined' ? globalThis : null);
  try {
    options.onBeforeStart?.();
  } catch {
    /* closing drawer is best-effort */
  }

  const microRitual = win ? win.__microRitualUI : null;
  if (microRitual && typeof microRitual.startBreath === 'function') {
    try {
      microRitual.startBreath(transition.durationSeconds * 1000, {
        durationMinutes: transition.durationMinutes,
        skipClarityBefore: true,
        source: `hacp-transition:${transition.id}`
      });
      return { ok: true, via: 'micro-ritual', transition };
    } catch {
      /* fall through to fallback */
    }
  }

  if (typeof options.fallbackStartSit === 'function') {
    try {
      const handled = options.fallbackStartSit(transition);
      if (handled !== false) {
        return { ok: true, via: 'fallback-sit', transition };
      }
    } catch {
      /* ignore */
    }
  }

  return { ok: false, via: 'unavailable', transition };
}
