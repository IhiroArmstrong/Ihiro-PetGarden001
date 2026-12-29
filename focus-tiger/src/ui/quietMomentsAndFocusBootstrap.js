/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2g + T150-K1i — runtime mount for the gentle Quiet Moments / Apple Focus toast.
 *
 * Mounted once from src/main.js. Creates the #2923 toast
 * (QuietMomentsAndFocusToastUI), which listens for the window events emitted by
 * the #2924 runtime bridges:
 *   - `focus-tiger:quiet-moments-nudge` when an idle / scheduled Quiet Moment is due;
 *   - `focus-tiger:apple-focus-mode` when an Apple Focus deep link changes the mode
 *     (the toast only shows a Work → Off transition).
 * The bridges and the Preferences cards share the persistent stores from
 * core/quietMomentsAndFocusSharedStores.js, so a Preferences change is persisted
 * and respected by the runtime.
 *
 * "Begin practice" clicks the formal product entry (#ft-home-begin-practice,
 * falling back to #btn-focus) — never a development-only hook. "Later" records a gentle
 * back-off: for Apple Focus it dismisses the pending Work → Off prompt in the
 * shared store; for Quiet Moments it remembers the dismissal for this session.
 *
 * On the web build without Electron / desktopShell the bridges stay silent, so
 * nothing pops up and nothing throws. No storage key is registered here.
 */

import { createQuietMomentsAndFocusToastUI } from './QuietMomentsAndFocusToastUI.js';
import {
  getSharedQuietMomentsStore,
  getSharedFocusCompanionStore,
  subscribeSharedQuietMomentsAndFocusStores
} from '../core/quietMomentsAndFocusSharedStores.js';
import { getLocale as defaultGetLocale, onLocaleChange as defaultOnLocaleChange } from '../locales/i18n.js';

export const QUIET_MOMENTS_FOCUS_BOOTSTRAP_GLOBAL = '__focusTigerQuietMomentsFocusToast';
export const BEGIN_PRACTICE_PRIMARY_ID = 'ft-home-begin-practice';
export const BEGIN_PRACTICE_FALLBACK_ID = 'btn-focus';
const TOAST_LATER_TESTID = 'quiet-moments-and-focus-toast-later';
const TOAST_CLOSE_TESTID = 'quiet-moments-and-focus-toast-close';
const TOAST_ROOT_TESTID = 'quiet-moments-and-focus-toast';

const ACTIVE = Symbol.for('focusTiger.quietMomentsFocusToast.bootstrap');

function safe(fn, fallback = undefined) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function usable(el) {
  if (!el || typeof el.click !== 'function') return false;
  if (el.disabled === true || el.hidden === true) return false;
  if (safe(() => el.getAttribute?.('aria-disabled'), null) === 'true') return false;
  if (safe(() => el.getAttribute?.('aria-hidden'), null) === 'true') return false;
  return true;
}

/**
 * Open practice through the formal product controls.
 * @param {any} doc
 * @returns {string | null} id of the control that was clicked
 */
export function openPracticeThroughFormalEntry(doc) {
  if (!doc || typeof doc.getElementById !== 'function') return null;
  for (const id of [BEGIN_PRACTICE_PRIMARY_ID, BEGIN_PRACTICE_FALLBACK_ID]) {
    const el = safe(() => doc.getElementById(id), null);
    if (!usable(el)) continue;
    if (safe(() => { el.click(); return true; }, false)) return id;
  }
  return null;
}

/**
 * @param {{
 *   window?: any,
 *   document?: any,
 *   locale?: string,
 *   getLocale?: () => string,
 *   onLocaleChange?: (fn: (locale: string) => void) => any,
 *   onBeginPractice?: (payload: any) => any,
 *   isPracticeActive?: () => boolean,
 *   quietMomentsStore?: any,
 *   focusCompanionStore?: any,
 *   createToast?: Function,
 *   toastOptions?: Record<string, any>
 * }} [options]
 */
export function mountQuietMomentsAndFocusBootstrap(options = {}) {
  const win = options.window ?? safe(() => (typeof window !== 'undefined' ? window : null), null);
  const doc = options.document ?? safe(() => win?.document ?? (typeof document !== 'undefined' ? document : null), null);
  if (!win || !doc) return null;

  const previous = safe(() => win[ACTIVE], null);
  if (previous && !previous.isDestroyed()) return previous;

  const quietStore = options.quietMomentsStore || safe(() => getSharedQuietMomentsStore(), null);
  const focusStore = options.focusCompanionStore || safe(() => getSharedFocusCompanionStore(), null);
  const readLocale = typeof options.getLocale === 'function' ? options.getLocale : defaultGetLocale;
  const initialLocale =
    options.locale ?? safe(() => readLocale(), undefined) ?? safe(() => doc.documentElement?.getAttribute?.('lang'), 'en') ?? 'en';

  let destroyed = false;
  /** Session back-off record for "Later" (never persisted). */
  const laterRecords = [];

  const beginPractice = (payload) => {
    if (typeof options.onBeginPractice === 'function') return options.onBeginPractice(payload);
    return openPracticeThroughFormalEntry(doc);
  };

  const createToast = options.createToast || createQuietMomentsAndFocusToastUI;
  let toast = null;
  try {
    toast = createToast({
      targetWindow: win,
      targetDocument: doc,
      locale: initialLocale,
      onBeginPractice: beginPractice,
      ...(typeof options.isPracticeActive === 'function' ? { isPracticeActive: options.isPracticeActive } : {}),
      ...(options.toastOptions || {})
    });
  } catch {
    toast = null;
  }

  function recordLater(kind) {
    const entry = { kind, at: Date.now() };
    laterRecords.push(entry);
    if (laterRecords.length > 20) laterRecords.shift();
    if (kind === 'apple-focus' && focusStore) {
      safe(() => {
        const prompt = focusStore.getWorkToOffPrompt?.();
        if (prompt && prompt.promptId && prompt.dismissed !== true) {
          focusStore.dismissWorkToOffPrompt(prompt.promptId);
        }
      });
    }
    return entry;
  }

  // "Later" / close are internal to the toast; observe them in the capture phase.
  const onDocumentClick = (event) => {
    if (destroyed) return;
    safe(() => {
      const target = event?.target;
      const button = typeof target?.closest === 'function'
        ? target.closest('[data-testid="' + TOAST_LATER_TESTID + '"], [data-testid="' + TOAST_CLOSE_TESTID + '"]')
        : null;
      if (!button) return;
      const root = typeof button.closest === 'function' ? button.closest('[data-testid="' + TOAST_ROOT_TESTID + '"]') : null;
      const source = safe(() => root?.getAttribute?.('data-source'), null) || 'quiet-moments';
      recordLater(source === 'apple-focus' ? 'apple-focus' : 'quiet-moments');
    });
  };
  const clickTarget = typeof doc.addEventListener === 'function' ? doc : null;
  if (clickTarget) safe(() => clickTarget.addEventListener('click', onDocumentClick, true));

  // Preferences / runtime writes to the shared stores: if Quiet Moments or the
  // companion is switched off while its reminder is showing, withdraw it.
  const unsubscribeStores = safe(() => subscribeSharedQuietMomentsAndFocusStores((change) => {
    if (destroyed || !toast) return;
    safe(() => {
      if (!toast.isVisible?.()) return;
      if (change?.source === 'quiet-moments' && quietStore && quietStore.getState()?.enabled === false) toast.dismiss();
      if (change?.source === 'apple-focus' && change.method === 'setEnabled' && focusStore && focusStore.getState()?.enabled === false) {
        toast.dismiss();
      }
    });
  }), null);

  let unsubscribeLocale = null;
  const subscribeLocale = typeof options.onLocaleChange === 'function' ? options.onLocaleChange : defaultOnLocaleChange;
  try {
    const off = subscribeLocale((locale) => {
      if (!destroyed && toast) safe(() => toast.setLocale(locale));
    });
    unsubscribeLocale = typeof off === 'function' ? off : null;
  } catch {
    unsubscribeLocale = null;
  }

  const onBeforeUnload = () => handle.destroy();
  safe(() => win.addEventListener?.('beforeunload', onBeforeUnload));

  const handle = {
    toast,
    quietMomentsStore: quietStore,
    focusCompanionStore: focusStore,
    beginPractice,
    setLocale(locale) {
      if (destroyed || !toast) return;
      safe(() => toast.setLocale(locale));
    },
    getLaterRecords() {
      return laterRecords.map((r) => ({ ...r }));
    },
    prefersReducedMotion() {
      return safe(() => win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true, false);
    },
    isDestroyed: () => destroyed,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (toast) safe(() => toast.destroy());
      toast = null;
      if (clickTarget) safe(() => clickTarget.removeEventListener('click', onDocumentClick, true));
      if (typeof unsubscribeStores === 'function') safe(() => unsubscribeStores());
      if (unsubscribeLocale) safe(() => unsubscribeLocale());
      safe(() => win.removeEventListener?.('beforeunload', onBeforeUnload));
      if (safe(() => win[ACTIVE], null) === handle) {
        try { delete win[ACTIVE]; } catch { win[ACTIVE] = null; }
      }
      if (safe(() => win[QUIET_MOMENTS_FOCUS_BOOTSTRAP_GLOBAL], null) === handle) {
        try { delete win[QUIET_MOMENTS_FOCUS_BOOTSTRAP_GLOBAL]; } catch { /* ignore */ }
      }
    }
  };

  try { win[ACTIVE] = handle; } catch { /* ignore */ }
  try { win[QUIET_MOMENTS_FOCUS_BOOTSTRAP_GLOBAL] = handle; } catch { /* ignore */ }
  return handle;
}
