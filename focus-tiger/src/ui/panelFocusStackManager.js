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
 * @param {string | null | undefined} value
 * @returns {number | null}
 */
function parseZ(value) {
  if (value == null) return null;
  const n = Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Computed z-index when a window is reachable; otherwise the inline value.
 *
 * @param {Element} el
 * @returns {number | null}
 */
function readEffectiveZ(el) {
  const doc = /** @type {HTMLElement} */ (el).ownerDocument;
  const view = doc && doc.defaultView;
  if (view && typeof view.getComputedStyle === 'function') {
    try {
      const computed = parseZ(view.getComputedStyle(el).zIndex);
      if (computed != null) return computed;
    } catch {
      // Fall through to inline style.
    }
  }
  return parseZ(/** @type {HTMLElement} */ (el).style?.zIndex);
}

/**
 * @param {Element} el
 * @returns {boolean}
 */
function looksLikeBackdrop(el) {
  if (!isElement(el)) return false;
  const id = typeof el.id === 'string' ? el.id : '';
  if (id.endsWith('-backdrop')) return true;
  const cls = typeof el.className === 'string' ? el.className : '';
  return /(^|\s)[^\s]*backdrop[^\s]*(\s|$)/.test(cls);
}

/**
 * Stem used to pair a panel with its own dim layer, e.g.
 * yin-support-modal -> yin-support, yin-tip-jar-card -> yin-tip-jar.
 *
 * @param {string} id
 * @returns {string}
 */
function panelStem(id) {
  return id.replace(/-(modal|card|panel|sheet|overlay)$/, '');
}

/**
 * Find the backdrop that belongs to a panel (same id stem), if any.
 *
 * @param {HTMLElement} panel
 * @returns {HTMLElement | null}
 */
export function findPairedBackdrop(panel) {
  if (!isElement(panel)) return null;
  const id = typeof panel.id === 'string' ? panel.id : '';
  const doc = panel.ownerDocument;
  if (id && doc && typeof doc.getElementById === 'function') {
    const stem = panelStem(id);
    for (const candidate of [id + '-backdrop', stem + '-backdrop']) {
      const found = doc.getElementById(candidate);
      if (found && found !== panel) return /** @type {HTMLElement} */ (found);
    }
  }
  const parent = panel.parentElement;
  if (!parent) return null;
  /** @type {Element[]} */
  let siblings = [];
  if (parent.children && typeof parent.children.length === 'number') {
    siblings = Array.from(parent.children);
  } else if (typeof parent.querySelectorAll === 'function') {
    siblings = Array.from(parent.querySelectorAll('*'));
  }
  const stem = id ? panelStem(id) : '';
  const panelClass = typeof panel.className === 'string' ? panel.className.split(/\s+/)[0] : '';
  for (const sib of siblings) {
    if (sib === panel || !looksLikeBackdrop(sib)) continue;
    const sid = typeof sib.id === 'string' ? sib.id : '';
    const scls = typeof sib.className === 'string' ? sib.className : '';
    if (stem && (sid.startsWith(stem) || scls.includes(stem))) {
      return /** @type {HTMLElement} */ (sib);
    }
    if (!stem && panelClass && scls.includes(panelClass)) {
      return /** @type {HTMLElement} */ (sib);
    }
  }
  return null;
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
  /** Authored z-index of each panel, captured before this manager writes inline z-index. */
  /** @type {WeakMap<Element, number | null>} */
  const authoredZMap = new WeakMap();
  /** Last inline z-index written by this manager (used to ignore our own style mutations). */
  /** @type {WeakMap<Element, string>} */
  const writtenZMap = new WeakMap();
  let destroyed = false;

  /**
   * @param {HTMLElement} el
   * @returns {number | null}
   */
  function authoredZ(el) {
    if (authoredZMap.has(el)) return authoredZMap.get(el) ?? null;
    const inline = el.style?.zIndex ?? '';
    let z = null;
    if (inline !== '' && writtenZMap.get(el) !== inline) {
      z = parseZ(inline);
    } else if (inline === '') {
      z = readEffectiveZ(el);
    }
    authoredZMap.set(el, z);
    return z;
  }

  /**
   * Lowest z-index this panel may receive without sinking under its own
   * authored layer or its own backdrop (e.g. Support modal 26 over dim 25,
   * Journey log 32 over dim 31). Never above the panel band ceiling.
   *
   * @param {HTMLElement} el
   * @returns {number}
   */
  function panelFloor(el) {
    let floor = baseZ;
    const own = authoredZ(el);
    if (own != null && own > floor) floor = own;
    const backdrop = findPairedBackdrop(el);
    if (backdrop) {
      const bz = readEffectiveZ(backdrop);
      if (bz != null && bz + 1 > floor) floor = bz + 1;
    }
    return Math.min(floor, ceilingZ);
  }

  /**
   * @param {HTMLElement} el
   * @param {number} z
   */
  function writeZ(el, z) {
    const next = String(z);
    if (el.style.zIndex === next) {
      writtenZMap.set(el, next);
      return;
    }
    el.style.zIndex = next;
    writtenZMap.set(el, next);
  }

  function pruneStack() {
    for (let i = stackOrder.length - 1; i >= 0; i--) {
      const el = stackOrder[i];
      if (!isPanelVisible(el)) {
        stackOrder.splice(i, 1);
      }
    }
  }

  /**
   * Re-assign z-index bottom -> top so that each panel is strictly above the
   * one below it and never below its own floor (authored z / backdrop + 1).
   * If the top would exceed the ceiling, compress downward from the ceiling
   * while keeping strict order; a lower panel only drops under its floor when
   * the band cannot fit every floor.
   */
  function applyStackZ() {
    const n = stackOrder.length;
    if (n === 0) return;
    const floors = stackOrder.map((el) => panelFloor(el));
    const assigned = new Array(n);
    let prev = baseZ - 1;
    for (let i = 0; i < n; i++) {
      assigned[i] = Math.max(prev + 1, floors[i]);
      prev = assigned[i];
    }
    if (assigned[n - 1] > ceilingZ) {
      assigned[n - 1] = ceilingZ;
      for (let i = n - 2; i >= 0; i--) {
        assigned[i] = Math.min(assigned[i], assigned[i + 1] - 1);
      }
    }
    for (let i = 0; i < n; i++) {
      writeZ(stackOrder[i], assigned[i]);
    }
  }

  /**
   * @param {HTMLElement | null | undefined} panelEl
   * @returns {number | null}
   */
  function bringToFront(panelEl) {
    if (destroyed || !isElement(panelEl) || isExcludedFromPanelStack(panelEl)) return null;
    authoredZ(panelEl);
    pruneStack();
    const existingIdx = stackOrder.indexOf(panelEl);
    if (existingIdx !== -1) {
      stackOrder.splice(existingIdx, 1);
    }
    stackOrder.push(panelEl);
    visibilityMap.set(panelEl, true);
    applyStackZ();
    const parsed = Number.parseInt(panelEl.style.zIndex, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  /**
   * @param {Element} el
   */
  function syncPanelVisibility(el) {
    if (!isTrackablePanel(el)) return;
    const nowVisible = isPanelVisible(el);
    const wasVisible = visibilityMap.get(el) === true;
    if (nowVisible === wasVisible) return;
    visibilityMap.set(el, nowVisible);
    if (nowVisible) {
      bringToFront(/** @type {HTMLElement} */ (el));
    } else {
      const idx = stackOrder.indexOf(/** @type {HTMLElement} */ (el));
      if (idx !== -1) {
        stackOrder.splice(idx, 1);
        applyStackZ();
      }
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

  /**
   * True when a style mutation is only this manager's own z-index write.
   *
   * @param {MutationRecord} mutation
   * @returns {boolean}
   */
  function isOwnZIndexWrite(mutation) {
    if (mutation.attributeName !== 'style') return false;
    const target = /** @type {HTMLElement} */ (mutation.target);
    const written = writtenZMap.get(target);
    if (written == null || target.style?.zIndex !== written) return false;
    const oldValue = mutation.oldValue;
    if (typeof oldValue !== 'string') return false;
    const strip = (css) =>
      css
        .split(';')
        .map((part) => part.trim())
        .filter((part) => part && !/^z-index\s*:/i.test(part))
        .join(';');
    const current = target.getAttribute?.('style') ?? '';
    return strip(oldValue) === strip(current);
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
          if (isOwnZIndexWrite(mutation)) continue;
          syncPanelVisibility(mutation.target);
        } else if (mutation.type === 'childList') {
          for (const added of mutation.addedNodes) {
            scanSubtree(added);
          }
          for (const removed of mutation.removedNodes) {
            if (isElement(removed)) {
              visibilityMap.set(removed, false);
              const idx = stackOrder.indexOf(/** @type {HTMLElement} */ (removed));
              if (idx !== -1) {
                stackOrder.splice(idx, 1);
                applyStackZ();
              }
            }
          }
        }
      }
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeOldValue: true,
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
