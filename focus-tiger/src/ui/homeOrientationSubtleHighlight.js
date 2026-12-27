/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home · subtle visual highlight for the saved cold-start orientation (D1–D4).
 *
 * Reads the persisted orientation through the existing reader
 * (readPersistedOrientationChoice → coldStartGoalGate) and marks at most ONE
 * existing Home entry with data-orientation-highlight="true". It only toggles
 * that attribute: no nodes are added, removed or reordered, no buttons, no
 * modal logic. Unselected / browse / growth-journey (D5) / unknown → no mark.
 *
 *   study-work  (D1 专注同坐)   → right rail "Sit with Yin"   #ft-home-v2-skeleton-right-sit-yin
 *   breath      (D2 呼吸微仪式) → centre "Begin Practice"     #ft-home-begin-practice (opens breath practice on Home v2)
 *   mindfulness (D3 正念静坐)   → right rail "Guided meditation" #ft-home-v2-skeleton-right-guided
 *   confide     (D4 Thought Drop) → right rail "Thought Drop"  #ft-home-v2-skeleton-right-thought-drop
 */

import { readPersistedOrientationChoice } from '../core/orientationHomeDefaults.js';
import { COLD_START_GOAL_CHOICE_LOCAL_KEY } from '../core/coldStartGoalGate.js';

export const HOME_ORIENTATION_HIGHLIGHT_ATTR = 'data-orientation-highlight';

/** Every Home entry this module may mark (used to clear stale marks). */
export const HOME_ORIENTATION_HIGHLIGHT_ENTRY_SELECTORS = Object.freeze([
  '#ft-home-v2-skeleton-right-sit-yin',
  '#ft-home-begin-practice',
  '#ft-home-v2-skeleton-right-guided',
  '#ft-home-v2-skeleton-right-thought-drop'
]);

/** Saved orientation id → existing Home entry selector. */
export const HOME_ORIENTATION_HIGHLIGHT_TARGETS = Object.freeze({
  'study-work': '#ft-home-v2-skeleton-right-sit-yin',
  breath: '#ft-home-begin-practice',
  mindfulness: '#ft-home-v2-skeleton-right-guided',
  confide: '#ft-home-v2-skeleton-right-thought-drop'
});

/**
 * @param {unknown} orientation
 * @returns {string | null} selector of the entry to highlight, or null for none.
 */
export function resolveHomeOrientationHighlightSelector(orientation) {
  if (typeof orientation !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(HOME_ORIENTATION_HIGHLIGHT_TARGETS, orientation)) {
    return null;
  }
  return HOME_ORIENTATION_HIGHLIGHT_TARGETS[orientation];
}

function safeStorage(win, name) {
  try {
    return win?.[name] ?? null;
  } catch {
    return null;
  }
}

/**
 * Apply the highlight for the saved orientation. Never throws.
 *
 * @param {Document | null | undefined} doc
 * @param {{ localStorage?: Storage | null, sessionStorage?: Storage | null, orientation?: unknown }} [options]
 * @returns {string | null} the highlighted selector, or null when nothing is highlighted.
 */
export function applyHomeOrientationHighlight(doc, options = {}) {
  if (!doc || typeof doc.querySelector !== 'function') return null;
  let orientation = options.orientation;
  if (orientation === undefined) {
    const win = doc.defaultView ?? (typeof window !== 'undefined' ? window : null);
    const local = 'localStorage' in options ? options.localStorage : safeStorage(win, 'localStorage');
    const session =
      'sessionStorage' in options ? options.sessionStorage : safeStorage(win, 'sessionStorage');
    orientation = readPersistedOrientationChoice(local, session);
  }
  const target = resolveHomeOrientationHighlightSelector(orientation);

  const seen = new Set();
  const clear = (el) => {
    if (!el || seen.has(el)) return;
    seen.add(el);
    try {
      if (el.getAttribute?.(HOME_ORIENTATION_HIGHLIGHT_ATTR) != null) {
        el.removeAttribute(HOME_ORIENTATION_HIGHLIGHT_ATTR);
      }
    } catch {
      // ignore
    }
  };
  for (const selector of HOME_ORIENTATION_HIGHLIGHT_ENTRY_SELECTORS) {
    try {
      clear(doc.querySelector(selector));
    } catch {
      // ignore
    }
  }
  try {
    const marked = doc.querySelectorAll?.(`[${HOME_ORIENTATION_HIGHLIGHT_ATTR}]`) ?? [];
    for (const el of Array.from(marked)) clear(el);
  } catch {
    // ignore
  }

  if (!target) return null;
  try {
    const el = doc.querySelector(target);
    if (!el || typeof el.setAttribute !== 'function') return null;
    el.setAttribute(HOME_ORIENTATION_HIGHLIGHT_ATTR, 'true');
    return target;
  } catch {
    return null;
  }
}

/** Clicks that may change the saved orientation (orientation card / Why Samatia deck / starter). */
const ORIENTATION_WRITE_CLICK_SELECTOR = [
  '[data-testid="cold-start-goal-card"]',
  '[data-choice]',
  '[data-secondary-id]',
  '[data-direction]'
].join(', ');

/**
 * Mount: apply now, then re-apply when the orientation may have changed
 * (same-tab clicks on orientation surfaces, cross-tab storage events, tab
 * refocus) and when Home v2 entries are (re)mounted.
 *
 * @param {Document | null | undefined} doc
 * @returns {() => void} unmount
 */
export function mountHomeOrientationSubtleHighlight(doc) {
  if (!doc || typeof doc.addEventListener !== 'function') return () => {};
  const win = doc.defaultView ?? (typeof window !== 'undefined' ? window : null);
  const refresh = () => {
    applyHomeOrientationHighlight(doc);
  };
  const schedule = () => {
    if (typeof win?.setTimeout === 'function') win.setTimeout(refresh, 0);
    else refresh();
  };

  const onClick = (event) => {
    const t = event?.target;
    if (t && typeof t.closest === 'function' && t.closest(ORIENTATION_WRITE_CLICK_SELECTOR)) {
      schedule();
    }
  };
  const onStorage = (event) => {
    if (!event || event.key == null || event.key === COLD_START_GOAL_CHOICE_LOCAL_KEY) schedule();
  };

  refresh();
  doc.addEventListener('click', onClick, false);
  win?.addEventListener?.('storage', onStorage);
  win?.addEventListener?.('focus', schedule);
  doc.addEventListener('visibilitychange', schedule);

  let observer = null;
  const Observer = win?.MutationObserver ?? (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
  if (typeof Observer === 'function' && doc.documentElement) {
    let pending = false;
    observer = new Observer(() => {
      // childList only: our own attribute writes never retrigger this.
      if (pending) return;
      pending = true;
      const run = () => {
        pending = false;
        refresh();
      };
      if (typeof win?.queueMicrotask === 'function') win.queueMicrotask(run);
      else Promise.resolve().then(run);
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  }

  return () => {
    doc.removeEventListener?.('click', onClick, false);
    win?.removeEventListener?.('storage', onStorage);
    win?.removeEventListener?.('focus', schedule);
    doc.removeEventListener?.('visibilitychange', schedule);
    observer?.disconnect?.();
  };
}
