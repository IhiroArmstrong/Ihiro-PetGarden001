/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Last home practice kind (Begin Practice v2 / Phase 1b).
 * @see focus-tiger/docs/HOME_LAYOUT_OPEN_ITEMS.md
 */

import { t } from '../locales/i18n.js';
import { invokeHandler } from './idleChromeOrchestration.js';
import { LAST_HOME_PRACTICE_STORAGE_KEY } from './localStateKeys.js';

export { LAST_HOME_PRACTICE_STORAGE_KEY };

/** @typedef {'sit' | 'quickstart' | 'five-moments' | 'ground-exercise' | 'micro-ritual'} LastHomePracticeKind */

export const LAST_HOME_PRACTICE_KINDS = Object.freeze([
  'sit',
  'quickstart',
  'five-moments',
  'ground-exercise',
  'micro-ritual'
]);

/** @type {LastHomePracticeKind | null} */
let pendingWriteKind = null;

/**
 * @param {Storage | null | undefined} storage
 * @returns {LastHomePracticeKind}
 */
function safeLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function getDocument() {
  return typeof document !== 'undefined' ? document : null;
}

export function readLastHomePracticeKind(storage) {
  try {
    const store = storage === undefined ? safeLocalStorage() : storage;
    const raw = store?.getItem(LAST_HOME_PRACTICE_STORAGE_KEY);
    if (!raw) return 'sit';
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return 'sit';
    const kind = parsed.kind;
    if (
      typeof kind === 'string' &&
      LAST_HOME_PRACTICE_KINDS.includes(/** @type {LastHomePracticeKind} */ (kind))
    ) {
      return /** @type {LastHomePracticeKind} */ (kind);
    }
  } catch {
    /* ignore */
  }
  return 'sit';
}

/**
 * @param {LastHomePracticeKind} kind
 * @param {Storage | null | undefined} [storage]
 * @returns {void}
 */
export function writeLastHomePracticeKind(kind, storage) {
  if (!LAST_HOME_PRACTICE_KINDS.includes(kind)) return;
  try {
    const store = storage === undefined ? safeLocalStorage() : storage;
    store?.setItem(
      LAST_HOME_PRACTICE_STORAGE_KEY,
      JSON.stringify({ kind })
    );
  } catch {
    /* ignore */
  }
}

/**
 * @param {LastHomePracticeKind | null} kind
 * @returns {void}
 */
export function setPendingLastHomePracticeWrite(kind) {
  if (kind && LAST_HOME_PRACTICE_KINDS.includes(kind)) {
    pendingWriteKind = kind;
  } else {
    pendingWriteKind = null;
  }
}

/**
 * @param {LastHomePracticeKind} fallback
 * @returns {LastHomePracticeKind}
 */
export function consumePendingLastHomePracticeWrite(fallback) {
  const kind = pendingWriteKind ?? fallback;
  pendingWriteKind = null;
  return kind;
}

/**
 * @param {LastHomePracticeKind} kind
 * @returns {string}
 */
export function labelKeyForLastHomePracticeKind(kind) {
  switch (kind) {
    case 'quickstart':
      return 'QUICK_START_ARIA';
    case 'five-moments':
      return 'FIVE_MOMENTS_IDLE_ENTRY';
    case 'ground-exercise':
      return 'GROUND_EXERCISE_MENU_LABEL';
    case 'micro-ritual':
      return 'HOME_MICRO_RITUAL_SHORT_LABEL';
    default:
      return 'HOME_BEGIN_PRACTICE';
  }
}

/**
 * @param {LastHomePracticeKind} kind
 * @returns {string}
 */
export function beginPracticeLabelForKind(kind) {
  if (kind === 'sit') {
    const focusEl = getDocument()?.getElementById('btn-focus');
    const sitText = focusEl?.textContent?.trim();
    if (sitText) return sitText;
  }
  return t(labelKeyForLastHomePracticeKind(kind));
}

/**
 * @param {LastHomePracticeKind} requested
 * @returns {LastHomePracticeKind}
 */
export function resolveAvailableLastHomePracticeKind(requested) {
  if (!LAST_HOME_PRACTICE_KINDS.includes(requested)) return 'sit';

  if (requested === 'quickstart') {
    const doc = getDocument();
    if (!doc) return 'sit';
    const quickEl = doc.getElementById('quick-start-focus');
    const homeNav = doc.querySelector(
      '.ft-wide-home-ctas, .ft-narrow-home-ctas'
    );
    const arrivalQuick = homeNav?.classList.contains('is-arrival-quick');
  if (
      (quickEl && !quickEl.hidden && !quickEl.disabled) ||
      (arrivalQuick && quickEl)
    ) {
      return 'quickstart';
    }
    return 'sit';
  }

  return requested;
}

/**
 * @param {LastHomePracticeKind} kind
 * @param {object} handlers
 * @param {{ clearStage?: () => void }} [opts]
 * @returns {boolean} whether an action was dispatched
 */
export function dispatchLastHomePracticeKind(kind, handlers, opts = {}) {
  const resolved = resolveAvailableLastHomePracticeKind(kind);

  if (resolved === 'quickstart') {
    setPendingLastHomePracticeWrite(resolved);
    invokeHandler(handlers, 'onQuickStart');
    return true;
  }
  if (resolved === 'five-moments') {
    setPendingLastHomePracticeWrite(resolved);
    opts.clearStage?.();
    invokeHandler(handlers, 'onFiveMoments');
    return true;
  }
  if (resolved === 'ground-exercise') {
    setPendingLastHomePracticeWrite(resolved);
    invokeHandler(handlers, 'onGroundExercise');
    return true;
  }
  if (resolved === 'micro-ritual') {
    setPendingLastHomePracticeWrite(resolved);
    invokeHandler(handlers, 'onMicroRitual');
    return true;
  }

  const focusEl = getDocument()?.getElementById('btn-focus');
  if (!focusEl || focusEl.disabled || focusEl.hidden) return false;
  setPendingLastHomePracticeWrite(resolved);
  const prev = focusEl.style.pointerEvents;
  focusEl.style.pointerEvents = 'auto';
  try {
    focusEl.click();
  } finally {
    focusEl.style.pointerEvents = prev;
  }
  return true;
}