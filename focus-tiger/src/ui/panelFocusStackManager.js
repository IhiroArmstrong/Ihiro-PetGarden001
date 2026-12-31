/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * SC-07 · Site-wide panel focus stack manager.
 *
 * Ensures that whichever feature panel, modal or drawer was most recently
 * opened or clicked sits on top of older open panels, while keeping dynamic
 * z-index values strictly inside the registered panel band
 * [Z.GLASS_CARD .. Z.NAV_FAN] so panels never cover the top bar, Voice OS
 * command bar (Z.VOICE_UNDO), toasts (Z.TOAST), or loading/confirm overlays.
 */

import { Z } from './zIndexLayers.js';

export const PANEL_STACK_BASE = Z.GLASS_CARD;
export const PANEL_STACK_CEILING = Z.NAV_FAN;

export const TRACKED_PANEL_SELECTOR = [
  '#help-center',
  '#email-journey-restore-panel',
  '#local-practice-data-panel',
  '#quiet-together-panel',
  '#focus-circle-panel',
  '#journey-log',
  '#growth-journey-detail',
  '#custom-rituals-library-panel',
  '#confide-to-yin-card',
  '#guided-meditation',
  '#simple-sit-overlay',
  '#in-app-notification-center-panel',
  '#hot-keys-overview',
  '#language-preference-panel',
  '#yin-personal-memory',
  '#presence-signals-panel',
  '#practice-marks-panel',
  '#five-moments-compass',
  '#art-collection-panel',
  '#digital-wallpapers-card',
  '#yin-support-modal',
  '#yin-membership-card',
  '#yin-tip-jar-card',
  '#yin-coin-panel',
  '#ground-exercise-choice',
  '#focus-duration-picker',
  '#in-app-feedback',
  '#onboarding-app-purpose',
  '#onboarding-wellness-detail',
  '#onboarding-privacy-sheet',
  '#co-practice-contract-panel',
  '#practice-study-consent-panel',
  '#reminder-preference-panel',
  '#work-end-preference-panel',
  '#always-on-top-preference-panel',
  '#global-sit-hotkey-preference-panel',
  '#window-layout-preference-panel',
  '#tray-today-sat-preference-panel',
  '#three-breaths-hotkey-preference-panel',
  '#system-tts-preference-panel',
  '#login-item-preference-panel',
  '#health-shortcut-log-preference-panel',
  '#input-rhythm-preference-panel',
  '#desk-start-preference',
  '.reflection-collection-panel__panel',
  '.reflection-periodic-lookback__panel',
  '.growth-portfolio__panel',
  '.qwc-collection .qwc-panel',
  '.inner-mirror-monthly__panel',
  '[class$="-pref__panel"]',
  '[role="dialog"]'
].join(', ');

const EXCLUDED_PANEL_SELECTOR = [
  '#ft-home-v2-topbar',
  '[data-testid="ft-home-v2-topbar"]',
  '#global-voice-os-bar',
  '.ft-voice-os-bar',
  '[data-testid="global-voice-os-bar"]',
  '.quiet-moments-and-focus-toast',
  '#mindful-acknowledge-toast',
  '#voice-command-undo-toast',
  '#ft-soft-update-prompt',
  '#contextual-tea-tip-bubble',
  '#today-direction-options-banner',
  '.today-direction-options-banner',
  '.samatia-notice-box',
  '[role="alert"]',
  '[role="status"]',
  '[role="alertdialog"]',
  '[data-confirm-dialog="true"]',
  '[data-panel-stack-ignore="true"]',
  '.ft-confirm-dialog',
  '[id$="-backdrop"]'
].join(', ');

/**
 * @param {unknown} node
 * @returns {node is HTMLElement}
 */
function isElement(node) {
  return Boolean(node && typeof node === 'object' && /** @type {Node} */ (node).nodeType === 1);
}

/**
 * @param {Element | null | undefined} el
 * @returns {boolean}
 */
export function isExcludedFromPanelStack(el) {
  if (!isElement(el)) return true;
  if (typeof el.matches === 'function' && el.matches(EXCLUDED_PANEL_SELECTOR)) return true;
  if (typeof el.closest === 'function' && el.closest(EXCLUDED_PANEL_SELECTOR)) return true;
  const cls = typeof el.className === 'string' ? el.className : '';
  if (/\bbackdrop\b|-backdrop\b|__backdrop\b/.test(cls)) return true;
  return false;
}

/**
 * @param {Element | null | undefined} el
 * @returns {boolean}
 */
export function isTrackablePanel(el) {
  if (!isElement(el)) return false;
  if (isExcludedFromPanelStack(el)) return false;
  if (typeof el.matches === 'function' && el.matches(TRACKED_PANEL_SELECTOR)) return true;
  return false;
}

/**
 * @param {Element | null | undefined} el
 * @returns {boolean}
 */
export function isPanelVisible(el) {
  if (!isElement(el)) return false;
  if ('isConnected' in el && !el.isConnected) return false;
  if (/** @type {HTMLElement} */ (el).hidden) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  const style = /** @type {HTMLElement} */ (el).style;
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  if (el.classList && (el.classList.contains('hidden') || el.classList.contains('is-hidden'))) {
    return false;
  }
  return true;
}

/**
 * @param {Element | null} startEl
 * @returns {HTMLElement | null}
 */
function findClosestTrackablePanel(startEl) {
  let cur = startEl;
  while (isElement(cur)) {
    if (isExcludedFromPanelStack(cur)) return null;
    if (isTrackablePanel(cur)) return /** @type {HTMLElement} */ (cur);
    cur = cur.parentElement;
  }
  return null;
}

/** @type {ReturnType<typeof initPanelFocusStackManager> | null} */
let activeManager = null;

/**
 * Bring a panel element to the front using the active site-wide manager
 * (or directly assign PANEL_STACK_BASE if no manager is initialized yet).
 *
 * @param {HTMLElement | null | undefined} panelEl
 * @returns {number | null}
 */
export function bringPanelToFront(panelEl) {
  if (!isElement(panelEl) || isExcludedFromPanelStack(panelEl)) return null;
  if (activeManager) return activeManager.bringToFront(panelEl);
  panelEl.style.zIndex = String(PANEL_STACK_BASE);
  return PANEL_STACK_BASE;
}

/**
 * Initialize the site-wide panel focus stack manager.
 *
 * @param {{
 *   doc?: Document,
 *   root?: HTMLElement | null,
 *   baseZ?: number,
 *   ceilingZ?: number
 * }} [options]
 */
export function initPanelFocusStackManager(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  const root = options.root ?? doc?.body ?? null;
  const baseZ = typeof options.baseZ === 'number' ? options.baseZ : PANEL_STACK_BASE;
  const ceilingZ = typeof options.ceilingZ === 'number' ? options.ceilingZ : PANEL_STACK_CEILING;

  /** @type {HTMLElement[]} */
  const stackOrder = [];
  /** @type {WeakMap<Element, boolean>} */
  const visibilityMap = new WeakMap();
  let topZ = baseZ - 1;
  let destroyed = false;

  function pruneStack() {
    for (let i = stackOrder.length - 1; i >= 0; i--) {
      const el = stackOrder[i];
      if (!isPanelVisible(el)) {
        stackOrder.splice(i, 1);
      }
    }
  }

  function renormalizeStack() {
    pruneStack();
    const span = Math.max(1, ceilingZ - baseZ + 1);
    const startIdx = stackOrder.length > span ? stackOrder.length - span : 0;
    let z = baseZ;
    for (let i = startIdx; i < stackOrder.length; i++) {
      stackOrder[i].style.zIndex = String(z);
      if (z < ceilingZ) z += 1;
    }
    topZ = stackOrder.length > 0 ? Math.min(ceilingZ, baseZ + (stackOrder.length - startIdx) - 1) : baseZ - 1;
  }

  /**
   * @param {HTMLElement | null | undefined} panelEl
   * @returns {number | null}
   */
  function bringToFront(panelEl) {
    if (destroyed || !isElement(panelEl) || isExcludedFromPanelStack(panelEl)) return null;
    pruneStack();
    const existingIdx = stackOrder.indexOf(panelEl);
    if (existingIdx !== -1) {
      stackOrder.splice(existingIdx, 1);
    }
    stackOrder.push(panelEl);

    if (topZ >= ceilingZ) {
      renormalizeStack();
    } else {
      topZ += 1;
      panelEl.style.zIndex = String(topZ);
    }
    visibilityMap.set(panelEl, true);
    const parsed = Number.parseInt(panelEl.style.zIndex, 10);
    return Number.isFinite(parsed) ? parsed : topZ;
  }

  /**
   * @param {Element} el
   */
  function syncPanelVisibility(el) {
    if (!isTrackablePanel(el)) return;
    const nowVisible = isPanelVisible(el);
    const wasVisible = visibilityMap.get(el) === true;
    visibilityMap.set(el, nowVisible);
    if (nowVisible && !wasVisible) {
      bringToFront(/** @type {HTMLElement} */ (el));
    } else if (!nowVisible && wasVisible) {
      const idx = stackOrder.indexOf(/** @type {HTMLElement} */ (el));
      if (idx !== -1) stackOrder.splice(idx, 1);
    }
  }

  /**
   * @param {Node} node
   */
  function scanSubtree(node) {
    if (!isElement(node)) return;
    if (isTrackablePanel(node)) syncPanelVisibility(node);
    if (typeof node.querySelectorAll === 'function') {
      const matches = node.querySelectorAll(TRACKED_PANEL_SELECTOR);
      for (const m of matches) {
        if (isTrackablePanel(m)) syncPanelVisibility(m);
      }
    }
  }

  /** @param {Event} event */
  function onPointerDown(event) {
    if (destroyed) return;
    const target = /** @type {Element | null} */ (event?.target ?? null);
    const panel = findClosestTrackablePanel(target);
    if (panel && isPanelVisible(panel)) {
      bringToFront(panel);
    }
  }

  if (root) {
    scanSubtree(root);
  }

  /** @type {MutationObserver | null} */
  let observer = null;
  if (root && typeof MutationObserver === 'function') {
    observer = new MutationObserver((mutations) => {
      if (destroyed) return;
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && isElement(mutation.target)) {
          syncPanelVisibility(mutation.target);
        } else if (mutation.type === 'childList') {
          for (const added of mutation.addedNodes) {
            scanSubtree(added);
          }
          for (const removed of mutation.removedNodes) {
            if (isElement(removed)) {
              visibilityMap.set(removed, false);
              const idx = stackOrder.indexOf(/** @type {HTMLElement} */ (removed));
              if (idx !== -1) stackOrder.splice(idx, 1);
            }
          }
        }
      }
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style', 'aria-hidden']
    });
  }

  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('pointerdown', onPointerDown, true);
  }

  const api = {
    bringToFront,
    getStackOrder() {
      pruneStack();
      return [...stackOrder];
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('pointerdown', onPointerDown, true);
      }
      stackOrder.length = 0;
      if (activeManager === api) {
        activeManager = null;
      }
    }
  };

  activeManager = api;
  return api;
}
