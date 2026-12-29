/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  applyCustomRitualPracticeDeepLink,
  classifyPracticeDeepLinkSearch,
  resolvePracticeDeepLinkApply
} from './practiceDeepLinkApply.js';
import { isPracticeDeepLinkBuiltinRitualId } from './practiceDeepLinkParse.js';
import { armPracticeDeepLinkFocusMinutes } from './practiceDeepLinkSessionMinutes.js';

export const PRACTICE_DEEP_LINK_TOAST_TESTID = 'practice-deep-link-toast';

/**
 * @param {object} deps
 * @param {() => string} deps.getSearch
 * @param {() => boolean} deps.isUiReady
 * @param {() => boolean} deps.isOverlayBusy
 * @param {() => string} deps.getSessionState
 * @param {() => boolean} deps.isCompletionPending
 * @param {() => boolean} deps.isDeferColdStart
 * @param {() => boolean} deps.isAlreadyOnSitPath
 * @param {() => 'ignore' | 'start-arrival' | string} deps.resolveSitClickWhenIdle
 * @param {() => boolean} deps.startSitArrival
 * @param {(minutes: number) => boolean} [deps.startBreathing]
 * @param {() => boolean} [deps.openGrounding]
 * @param {(ritualId: string) => boolean} [deps.startRitualPreset]
 * @param {(ritualId: string) => unknown} [deps.startCustomRitual]
 * @param {() => boolean} [deps.openConfide]
 * @param {(kind: import('./practiceDeepLinkApply.js').PracticeDeepLinkToastKind) => void} deps.showToast
 * @param {(fn: () => void, ms: number) => unknown} [deps.schedule]
 * @param {(id: unknown) => void} [deps.clearSchedule]
 */
export function createPracticeDeepLinkWebHost(deps) {
  /** @type {import('./practiceDeepLinkApply.js').PracticeDeepLinkClassified | null} */
  let pending = null;
  let consumed = false;
  let pollId = /** @type {unknown} */ (null);
  const schedule = deps.schedule ?? ((fn, ms) => setInterval(fn, ms));
  const clearSchedule = deps.clearSchedule ?? ((id) => clearInterval(id));

  function stopPoll() {
    if (pollId != null) {
      clearSchedule(pollId);
      pollId = null;
    }
  }

  function finish() {
    consumed = true;
    pending = null;
    stopPoll();
  }

  function classifiedNow(searchOverride) {
    const raw = searchOverride !== undefined ? searchOverride : deps.getSearch();
    return classifyPracticeDeepLinkSearch(raw);
  }

  function tryApply(searchOverride) {
    if (consumed) return 'ignore';
    const classified = pending ?? classifiedNow(searchOverride);
    if (
      classified.intent &&
      (classified.kind === 'sit' ||
        classified.kind === 'breathing' ||
        classified.kind === 'grounding' ||
        classified.kind === 'ritual' ||
        classified.kind === 'confide')
    ) {
      pending = classified;
    }
    const result = resolvePracticeDeepLinkApply({
      classified: pending ?? classified,
      uiReady: deps.isUiReady(),
      overlayBusy: deps.isOverlayBusy(),
      sessionState: deps.getSessionState(),
      completionPending: deps.isCompletionPending(),
      deferColdStart: deps.isDeferColdStart(),
      alreadyOnSitPath: deps.isAlreadyOnSitPath(),
      sitAction: deps.resolveSitClickWhenIdle()
    });

    if (result.action === 'defer') {
      if (pollId == null) {
        pollId = schedule(() => {
          tryApply();
        }, 400);
      }
      return 'defer';
    }

    if (result.action === 'ignore') {
      return 'ignore';
    }
    if (result.action === 'discard-silent') {
      finish();
      return 'discard-silent';
    }
    if (result.action === 'toast-discard') {
      deps.showToast('discard');
      finish();
      return 'toast-discard';
    }
    if (result.action === 'toast-busy') {
      deps.showToast('busy');
      finish();
      return 'toast-busy';
    }
    if (result.action === 'consume-quiet') {
      finish();
      return 'consume-quiet';
    }
    if (result.action === 'apply-sit' && result.intent && 'minutes' in result.intent) {
      armPracticeDeepLinkFocusMinutes(result.intent.minutes);
      try {
        deps.startSitArrival();
      } finally {
        finish();
      }
      return 'apply-sit';
    }
    if (result.action === 'apply-breathing' && result.intent && 'minutes' in result.intent) {
      try {
        deps.startBreathing?.(result.intent.minutes);
      } finally {
        finish();
      }
      return 'apply-breathing';
    }
    if (result.action === 'apply-grounding') {
      try {
        deps.openGrounding?.();
      } finally {
        finish();
      }
      return 'apply-grounding';
    }
    if (result.action === 'apply-ritual' && result.intent && 'ritualId' in result.intent) {
      try {
        if (
          result.intent.isCustom !== true &&
          isPracticeDeepLinkBuiltinRitualId(result.intent.ritualId)
        ) {
          deps.startRitualPreset?.(result.intent.ritualId);
        } else if (typeof deps.startCustomRitual === 'function') {
          deps.startCustomRitual(result.intent.ritualId);
        } else {
          applyCustomRitualPracticeDeepLink(result.intent.ritualId, {
            showToast: deps.showToast
          });
        }
      } finally {
        finish();
      }
      return 'apply-ritual';
    }
    if (result.action === 'apply-confide') {
      try {
        deps.openConfide?.();
      } finally {
        finish();
      }
      return 'apply-confide';
    }
    return result.action;
  }

  /**
   * Handle a live in-page deep link delivered by Electron (`ft-practice-deep-link`).
   * @param {string} [search]
   */
  function handleIncomingSearch(search) {
    consumed = false;
    pending = null;
    stopPoll();
    return tryApply(search);
  }

  function noteReady() {
    return tryApply();
  }

  return { noteReady, tryApply, handleIncomingSearch, dispose: finish };
}
