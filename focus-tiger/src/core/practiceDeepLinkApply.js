/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Web B-slice + T149-K1 Apple Shortcuts: decide what a parsed practice deep link
 * should do. Legacy `breath` / `micro` stay parse-ok and discard with a hint;
 * `sit`, `breathing`, `grounding`, `ritual`, and `confide` route to real UI entries.
 * No fetch. No localStorage.
 */

import { checkoutKindFromSearch } from './desktopCheckoutConfirm.js';
import {
  PRACTICE_DEEP_LINK_START_PARAM,
  parsePracticeDeepLink
} from './practiceDeepLinkParse.js';

/**
 * @typedef {(
 *   | 'none'
 *   | 'checkout'
 *   | 'sit'
 *   | 'breathing'
 *   | 'grounding'
 *   | 'ritual'
 *   | 'confide'
 *   | 'unsupported'
 *   | 'invalid'
 * )} PracticeDeepLinkClassKind
 */

/**
 * @typedef {{
 *   kind: PracticeDeepLinkClassKind,
 *   intent?: import('./practiceDeepLinkParse.js').PracticeDeepLinkIntent
 * }} PracticeDeepLinkClassified
 */

/**
 * @typedef {(
 *   | 'ignore'
 *   | 'defer'
 *   | 'apply-sit'
 *   | 'apply-breathing'
 *   | 'apply-grounding'
 *   | 'apply-ritual'
 *   | 'apply-confide'
 *   | 'consume-quiet'
 *   | 'toast-busy'
 *   | 'toast-discard'
 *   | 'discard-silent'
 * )} PracticeDeepLinkAction
 */

const ACTIONABLE_KINDS = Object.freeze({
  sit: 'apply-sit',
  breathing: 'apply-breathing',
  grounding: 'apply-grounding',
  ritual: 'apply-ritual',
  confide: 'apply-confide'
});

/**
 * @param {unknown} search
 * @returns {PracticeDeepLinkClassified}
 */
export function classifyPracticeDeepLinkSearch(search) {
  try {
    if (checkoutKindFromSearch(search)) {
      return { kind: 'checkout' };
    }
  } catch {
    return { kind: 'none' };
  }
  const params = new URLSearchParams(String(search ?? '').replace(/^\?/, ''));
  const startRaw = params.get(PRACTICE_DEEP_LINK_START_PARAM);
  if (startRaw == null || String(startRaw).trim() === '') {
    return { kind: 'none' };
  }
  const parsed = parsePracticeDeepLink(search);
  if (!parsed) {
    return { kind: 'invalid' };
  }
  if (parsed.start === 'breath' || parsed.start === 'micro') {
    return { kind: 'unsupported', intent: parsed };
  }
  return { kind: parsed.start, intent: parsed };
}

/**
 * @param {object} input
 * @param {PracticeDeepLinkClassified} input.classified
 * @param {boolean} input.uiReady
 * @param {boolean} input.overlayBusy
 * @param {string} input.sessionState
 * @param {boolean} input.completionPending
 * @param {boolean} input.deferColdStart
 * @param {boolean} input.alreadyOnSitPath
 * @param {'ignore' | 'start-arrival' | string} input.sitAction
 * @returns {{ action: PracticeDeepLinkAction, intent?: import('./practiceDeepLinkParse.js').PracticeDeepLinkIntent }}
 */
export function resolvePracticeDeepLinkApply({
  classified,
  uiReady,
  overlayBusy,
  sessionState,
  completionPending,
  deferColdStart,
  alreadyOnSitPath,
  sitAction
} = {}) {
  if (!classified || typeof classified !== 'object') {
    return { action: 'ignore' };
  }
  if (classified.kind === 'none' || classified.kind === 'checkout') {
    return { action: 'ignore' };
  }
  if (classified.kind === 'invalid' || classified.kind === 'unsupported') {
    return {
      action: uiReady ? 'toast-discard' : 'discard-silent'
    };
  }

  const applyAction = /** @type {PracticeDeepLinkAction | undefined} */ (
    typeof classified.kind === 'string' &&
      Object.prototype.hasOwnProperty.call(ACTIONABLE_KINDS, classified.kind)
      ? ACTIONABLE_KINDS[classified.kind]
      : undefined
  );
  if (!applyAction) {
    return { action: 'ignore' };
  }

  const intent = classified.intent;
  if (deferColdStart) {
    return { action: 'defer', intent };
  }
  if (classified.kind === 'sit' && alreadyOnSitPath) {
    return { action: 'consume-quiet', intent };
  }

  const sessionBusy =
    sessionState === 'FOCUSING' ||
    sessionState === 'CELEBRATE' ||
    completionPending === true;
  if (
    overlayBusy ||
    sessionBusy ||
    (classified.kind === 'sit' && sitAction === 'ignore')
  ) {
    return { action: 'toast-busy', intent };
  }
  return { action: applyAction, intent };
}
