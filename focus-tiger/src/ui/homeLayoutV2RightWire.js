/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { isHomeLayoutV2ThoughtDropRightRowVisible } from '../core/confide/confideUserVisibilityGate.js';
import { isContemplativeInquiryMenuVisible } from '../core/contemplativeInquiryMemory.js';
import { isGuidedMeditationAvailable } from '../core/guidedMeditationScriptCatalog.js';
import {
  getSharedSimpleSitUI,
  setSharedSimpleSitLeaveLineHandler
} from './sharedSimpleSitUI.js';
import { getSharedHacpDrawerUI } from './hacp/HacpDrawerUI.js';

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
    case 'hacp':
      return true;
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
  '.session-start-dock__panel',
  // T134-K5: the shared five-step Sit with Yin overlay owns the stage too.
  '#simple-sit-overlay'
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
 * Opens Thought Drop the same way the right-rail Thought Drop card does.
 * @param {ReturnType<typeof getHomeLayoutV2Phase2IdleStores>} [stores]
 * @returns {void}
 */
function openThoughtDropFromRightRail(
  stores = getHomeLayoutV2Phase2IdleStores()
) {
  const openThoughtDrop = stores?.openThoughtDropFromHomeV2RightRail;
  if (typeof openThoughtDrop === 'function') {
    openThoughtDrop();
    return;
  }
  const confideUi =
    typeof globalThis !== 'undefined' ? globalThis.__confideToYin : null;
  if (confideUi && typeof confideUi.open === 'function') {
    confideUi.open({ fromHomeV2RightRail: true });
  }
}

/**
 * T134-K5: lazily mount one SimpleSitUI for the right-rail Sit with Yin card.
 * Reuses SimpleSitUI's public API only (SimpleSitUI.js itself is untouched).
 * The closing-step "Leave a line with Yin" entry closes the sit and opens
 * Thought Drop through the same right-rail path.
 * @returns {void}
 */
export function openSimpleSitFromRightRail() {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    // Shared with the Confide practice bridge: one SimpleSitUI per document.
    const sharedSimpleSit = getSharedSimpleSitUI();
    if (sharedSimpleSit.isOverlayOpen()) return;
    setSharedSimpleSitLeaveLineHandler(() => {
      try {
        sharedSimpleSit.close();
      } catch {
        /* closing is best-effort */
      }
      openThoughtDropFromRightRail();
    });
    sharedSimpleSit.open();
  } catch {
    /* a missing document API must not break the home rail */
  }
}

/**
 * @param {string} proxy
 * @returns {void}
 */
/**
 * T167-K1: open the HACP (Human-AI Co-Practice) light drawer from right-rail slot 1.
 * @returns {void}
 */
export function openHacpDrawerFromRightRail() {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    const drawer = getSharedHacpDrawerUI({
      doc: document,
      win: typeof globalThis !== 'undefined' ? globalThis : null,
      onOpenSitWithYin: () => openSimpleSitFromRightRail(),
      onOpenThoughtDrop: () => openThoughtDropFromRightRail()
    });
    drawer.toggle();
  } catch {
    /* a missing document API must not break the home rail */
  }
}

export function activateHomeLayoutV2RightEntry(proxy) {
  if (isBlockingPracticeOverlayOpen()) return;
  dismissOrphanWideMoreBackdrop();
  const stores = getHomeLayoutV2Phase2IdleStores();
  if (proxy === 'hacp') {
    openHacpDrawerFromRightRail();
    return;
  }
  if (proxy === 'confide') {
    openThoughtDropFromRightRail(stores);
    return;
  }
  // T134-K5: right-rail Sit with Yin opens the shared five-step quiet sit
  // (SimpleSitUI, T134-K1). The multi-step Arrival practice stays reachable
  // from the ⋯ menu as "Arrival Practice" (T134-K3). Not Quiet Together.
  if (proxy === 'quiet-together') {
    openSimpleSitFromRightRail();
    return;
  }
  const wide = stores?.wide;
  if (!wide?.proxyMenuItem) return;
  wide.proxyMenuItem(proxy);
}