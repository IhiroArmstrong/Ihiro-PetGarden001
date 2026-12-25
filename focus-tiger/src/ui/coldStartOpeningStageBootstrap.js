/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { createSpriteOpeningMediaAdapter } from '../core/coldStartOpeningStageConfig.js';
import { markColdStartGoalSeen } from '../core/coldStartGoalGate.js';
import { ColdStartOpeningStageUI } from './ColdStartOpeningStageUI.js';

/**
 * Practice / ritual surfaces that only exist (or are only un-hidden) while the
 * user is inside that practice. If any of them shows up, the user has already
 * started a ritual or practice, so the first-run opening stage must not cover
 * home when they come back.
 *
 * - `#ritual-flow`: Morning / emotional-reset / work-transition RitualFlow
 *   (created on open, removed on leave / done).
 * - `#micro-ritual`, `#arrival-practice`: created on open, removed on close.
 * - `[data-testid="guided-meditation"]`, `#focus-sit-adjust`: mounted hidden,
 *   un-hidden while the guided meditation / sit session is running.
 */
export const PRACTICE_STARTED_SURFACE_SELECTORS = Object.freeze([
  '#ritual-flow',
  '#micro-ritual',
  '#arrival-practice',
  '[data-testid="guided-meditation"]',
  '#focus-sit-adjust'
]);

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function matchesPracticeSurface(el) {
  if (!el || el.nodeType !== 1 || typeof el.matches !== 'function') return false;
  for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
    try {
      if (el.matches(selector)) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

/**
 * A ritual opened and closed within the same frame is already detached when the
 * observer callback runs, so also look at nodes that were added.
 */
function recordsShowPracticeSurface(records) {
  for (const record of Array.from(records ?? [])) {
    if (!record) continue;
    if (record.type === 'attributes') {
      if (matchesPracticeSurface(record.target) && isShown(record.target)) {
        return true;
      }
      continue;
    }
    for (const node of Array.from(record.addedNodes ?? [])) {
      if (node?.nodeType !== 1) continue;
      if (matchesPracticeSurface(node) && isShown(node)) return true;
      if (typeof node.querySelectorAll === 'function') {
        for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
          let inner = [];
          try {
            inner = Array.from(node.querySelectorAll(selector));
          } catch {
            inner = [];
          }
          if (inner.some((el) => isShown(el))) return true;
        }
      }
    }
  }
  return false;
}

function isShown(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) {
    return false;
  }
  return true;
}

/**
 * @param {Document | null | undefined} doc
 * @returns {boolean} true when a ritual / practice surface is currently shown.
 */
export function isPracticeSurfaceShown(doc) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  for (const selector of PRACTICE_STARTED_SURFACE_SELECTORS) {
    let nodes;
    try {
      nodes = doc.querySelectorAll(selector);
    } catch {
      continue;
    }
    for (const node of Array.from(nodes ?? [])) {
      if (isShown(node)) return true;
    }
  }
  return false;
}

/**
 * Watch the document for ritual / practice surfaces. The first time one is
 * shown, persist the cold-start "seen" flag (same flag Skip / finishing the
 * opening writes) so returning home — or reloading later — never re-offers the
 * first-run opening stage. Manual replay from the "?" menu is unaffected.
 *
 * @param {{
 *   doc?: Document | null,
 *   storage?: Storage | null,
 *   MutationObserver?: typeof MutationObserver
 * }} [options]
 * @returns {{ started: boolean, check: () => boolean, disconnect: () => void }}
 */
export function watchPracticeStartedForOpeningStage(options = {}) {
  const doc =
    options.doc !== undefined
      ? options.doc
      : typeof document !== 'undefined'
        ? document
        : null;
  const storage =
    options.storage !== undefined ? options.storage : defaultStorage();
  const Observer =
    options.MutationObserver !== undefined
      ? options.MutationObserver
      : typeof MutationObserver !== 'undefined'
        ? MutationObserver
        : null;

  const state = {
    started: false,
    check(records) {
      if (state.started) return true;
      if (!isPracticeSurfaceShown(doc) && !recordsShowPracticeSurface(records)) {
        return false;
      }
      state.started = true;
      markColdStartGoalSeen(storage);
      state.disconnect();
      return true;
    },
    disconnect() {
      observer?.disconnect?.();
      observer = null;
    }
  };

  /** @type {MutationObserver | null} */
  let observer = null;
  if (doc?.body && typeof Observer === 'function') {
    try {
      observer = new Observer((records) => {
        state.check(records);
      });
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden']
      });
    } catch {
      observer = null;
    }
  }
  state.check();
  return state;
}

/**
 * @param {HTMLElement} mountRoot
 * @param {object} deps
 * @returns {ColdStartOpeningStageUI}
 */
export function bootstrapColdStartOpeningStageUI(mountRoot, deps) {
  const mediaAdapter =
    deps.mediaAdapter ??
    createSpriteOpeningMediaAdapter(deps.emotionController ?? null);
  const ui = new ColdStartOpeningStageUI(
    mountRoot,
    deps.withIdleOverlayOccupancySync({
      mediaAdapter,
      onOpen: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      },
      onClose: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      }
    })
  );

  const practiceWatch = watchPracticeStartedForOpeningStage({
    doc: deps.document,
    storage: deps.storage
  });
  const originalOpen = ui.open.bind(ui);
  ui.open = (options = {}) => {
    // First-run offer only: never cover home after a ritual / practice started.
    // "?" menu replay passes { manual: true } and stays available.
    if (!options?.manual && practiceWatch.check()) return;
    return originalOpen(options);
  };
  ui.practiceStartedWatch = practiceWatch;
  return ui;
}
