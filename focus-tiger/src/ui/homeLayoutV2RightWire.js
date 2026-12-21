/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { isHomeLayoutV2ThoughtDropRightRowVisible } from '../core/confide/confideUserVisibilityGate.js';
import { isContemplativeInquiryMenuVisible } from '../core/contemplativeInquiryMemory.js';
import { isGuidedMeditationAvailable } from '../core/guidedMeditationScriptCatalog.js';

/** M4: five right-rail entries open real panels (not menu-group previews). */
export const HOME_V2_RIGHT_M4_NO_MORE_MENU = true;

/**
 * @param {string} proxy
 * @returns {boolean}
 */
export function isHomeLayoutV2RightRowVisible(proxy) {
  switch (proxy) {
    case 'confide':
      return isHomeLayoutV2ThoughtDropRightRowVisible();
    case 'guided-meditation':
      return isGuidedMeditationAvailable();
    case 'contemplative-inquiry': {
      // isContemplativeInquiryMenuVisible() falls back to the global
      // localStorage getter, which throws SecurityError when restricted.
      let storage = null;
      try {
        storage = globalThis.localStorage ?? null;
      } catch {
        storage = null;
      }
      return isContemplativeInquiryMenuVisible(
        storage ?? { getItem: () => null }
      );
    }
    case 'quiet-together':
      // 5173 #2123 follow-up: Sit with Yin opens Arrival (btn-focus), not Quiet Together.
      // Keep the row visible even when Quiet Together is disabled.
      return true;
    default:
      return true;
  }
}

/**
 * @returns {void}
 */
export function dismissOrphanWideMoreBackdrop() {
  if (typeof document === 'undefined') return;
  const menu = document.getElementById('ft-wide-more-menu');
  const backdrop = document.getElementById('ft-wide-more-backdrop');
  if (!backdrop || backdrop.hidden) return;
  if (menu?.hidden === false) return;
  backdrop.hidden = true;
  backdrop.classList.remove('is-visible');
}

/**
 * Practice overlays that own the centre stage. While one of them is mounted and
 * visible, the wide right-rail cards sit outside it and stay clickable; opening
 * Thought Drop / Guided Meditation / Practice Log from there stacked a second
 * panel under the overlay and could cover its close / continue controls.
 * Each of these roots is created on open and removed on teardown (the
 * companion-mode panel stays mounted and uses the hidden attribute).
 */
export const HOME_V2_RIGHT_BLOCKING_OVERLAY_SELECTORS = Object.freeze([
  '#tiger-reflection-moment',
  '#focus-duration-picker',
  '#arrival-practice',
  '#micro-ritual',
  '.session-start-dock__panel'
]);

/**
 * @param {Element | null | undefined} el
 * @returns {boolean}
 */
function isOverlayVisiblyOpen(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  if (typeof el.getAttribute === 'function') {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) return false;
  }
  const style = el.style;
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return true;
}

/**
 * @param {Document | null} [doc]
 * @returns {boolean} true when a reflection / pre-start practice overlay is open.
 */
export function isBlockingPracticeOverlayOpen(
  doc = typeof document !== 'undefined' ? document : null
) {
  if (!doc || typeof doc.querySelector !== 'function') return false;
  for (const selector of HOME_V2_RIGHT_BLOCKING_OVERLAY_SELECTORS) {
    const nodes =
      typeof doc.querySelectorAll === 'function'
        ? Array.from(doc.querySelectorAll(selector))
        : [doc.querySelector(selector)];
    if (nodes.some((el) => isOverlayVisiblyOpen(el))) return true;
  }
  return false;
}

/**
 * @param {string} proxy
 * @returns {void}
 */
export function activateHomeLayoutV2RightEntry(proxy) {
  if (isBlockingPracticeOverlayOpen()) return;
  dismissOrphanWideMoreBackdrop();
  const stores = getHomeLayoutV2Phase2IdleStores();
  if (proxy === 'confide') {
    const openThoughtDrop = stores?.openThoughtDropFromHomeV2RightRail;
    if (typeof openThoughtDrop === 'function') {
      openThoughtDrop();
      return;
    }
    const confideUi =
      typeof globalThis !== 'undefined' ? globalThis.__confideToYin : null;
    if (confideUi && typeof confideUi.open === 'function') {
      confideUi.open({ fromHomeV2RightRail: true });
      return;
    }
  }
  // 5173 #6 (F-102): right-rail Sit with Yin opens Arrival practice (same path as the Sit ball, which clicks #btn-focus), not Quiet Together.
  if (proxy === 'quiet-together') {
    const sit = typeof document !== 'undefined' ? document.getElementById('btn-focus') : null;
    if (!sit || sit.disabled) return;
    const prev = sit.style.pointerEvents;
    sit.style.pointerEvents = 'auto';
    sit.click();
    sit.style.pointerEvents = prev;
    return;
  }
  const wide = stores?.wide;
  if (!wide?.proxyMenuItem) return;
  wide.proxyMenuItem(proxy);
}