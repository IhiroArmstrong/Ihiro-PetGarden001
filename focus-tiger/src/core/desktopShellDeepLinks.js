/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  PRACTICE_DEEP_LINK_EVENT,
  replacePracticeDeepLinkSearch
} from './practiceDeepLinkLocation.js';

/**
 * Checkout resume + practice in-page query (Electron C). Sit apply stays on Web B.
 *
 * @param {object} deps
 * @param {() => boolean} deps.isDesktopShell
 * @param {(search?: string) => unknown} deps.resumeCheckout
 * @param {() => null | { onShellVisibility?: Function, onCheckoutReturn?: Function, onPracticeDeepLink?: Function }} deps.getShell
 * @param {() => unknown} deps.readCheckoutPending
 * @param {typeof document} [deps.doc]
 * @param {typeof window} [deps.win]
 */
export function attachDesktopShellDeepLinks(deps) {
  if (!deps.isDesktopShell()) return () => {};
  const doc = deps.doc ?? document;
  const win = deps.win ?? window;
  const safeResumeCheckout = (search) => {
    try {
      const res = search === undefined ? deps.resumeCheckout() : deps.resumeCheckout(search);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore checkout resume failure in background listener.
    }
  };
  const tickCheckout = () => {
    safeResumeCheckout();
  };
  const onVisibilityChange = () => {
    if (doc.visibilityState === 'visible') tickCheckout();
  };
  doc.addEventListener('visibilitychange', onVisibilityChange);
  win.addEventListener('focus', tickCheckout);
  const shell = deps.getShell();
  const unsubs = [];
  const collectUnsub = (maybeUnsub) => {
    if (typeof maybeUnsub === 'function') unsubs.push(maybeUnsub);
  };
  collectUnsub(
    shell?.onShellVisibility?.((payload) => {
      if (payload?.hidden === false) tickCheckout();
    })
  );
  collectUnsub(
    shell?.onCheckoutReturn?.((search) => {
      safeResumeCheckout(search);
    })
  );
  collectUnsub(
    shell?.onPracticeDeepLink?.((search) => {
      replacePracticeDeepLinkSearch(win.history, win.location, search);
      win.dispatchEvent(
        new CustomEvent(PRACTICE_DEEP_LINK_EVENT, { detail: { search } })
      );
    })
  );
  tickCheckout();
  const intervalId = win.setInterval(() => {
    if (!deps.readCheckoutPending()) return;
    tickCheckout();
  }, 2500);

  let detached = false;
  return () => {
    if (detached) return;
    detached = true;
    doc.removeEventListener?.('visibilitychange', onVisibilityChange);
    win.removeEventListener?.('focus', tickCheckout);
    if (intervalId != null) {
      if (typeof win.clearInterval === 'function') {
        win.clearInterval(intervalId);
      } else {
        clearInterval(intervalId);
      }
    }
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // Ignore teardown error from shell bridge.
      }
    }
    unsubs.length = 0;
  };
}
