/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Soft upsell notice for free users who click a paid feature.
 * Uses samatia-notice-box info tone + a Support Yin link (not Membership card).
 * zh UI shows English copy; ja uses gentle Japanese (PO 2026-12-21).
 */

import { t, getLocale, onLocaleChange } from '../locales/i18n.js';
import { NOTICE_BOX_CLASS, NOTICE_TONE_CLASSES } from './uiNoticeBox.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'free-user-paid-feature-notice';
const STYLE_ID = 'free-user-paid-feature-notice-styles';
const DEFAULT_VISIBLE_MS = 8_000;

export const FREE_USER_PAID_FEATURE_NOTICE_TESTID =
  'free-user-paid-feature-notice';
export const FREE_USER_PAID_FEATURE_NOTICE_LINK_TESTID =
  'free-user-paid-feature-notice-link';
export const FREE_USER_PAID_FEATURE_NOTICE_SELECTOR =
  '[data-testid="free-user-paid-feature-notice"]';

/**
 * Prefer Japanese UI copy; zh and all others use English.
 * @param {string} [locale]
 * @returns {'en' | 'ja'}
 */
export function resolveFreeUserPaidFeatureNoticeLocale(locale = getLocale()) {
  const base = String(locale || 'en')
    .toLowerCase()
    .split(/[-_]/)[0];
  return base === 'ja' ? 'ja' : 'en';
}

/**
 * Formal Support Yin open path (production `window.__supportYin`, not DEV-only).
 * @returns {boolean}
 */
export function openSupportYinFromNotice() {
  try {
    const ui =
      typeof window !== 'undefined' ? /** @type {any} */ (window).__supportYin : null;
    if (ui && typeof ui.open === 'function') {
      ui.open();
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

function injectStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
#${ROOT_ID} {
  position: fixed;
  left: 50%;
  /* Above the home "Whenever you are ready" line + Begin Practice, over the
     lower cushion area of the scene; never covers the button or Yin's face. */
  bottom: 27%;
  transform: translateX(-50%);
  z-index: ${Z.TOAST};
  max-width: min(420px, calc(100vw - 32px));
  pointer-events: auto;
}
/* My Practices is a centered dialog whose list actions (New practice /
   Import from link or code) sit right where the bottom: 27% toast lands.
   While that panel is open the notice is docked into the panel header as an
   in-flow banner instead, so it never covers those buttons. */
#${ROOT_ID}[data-placement="my-practices-inline"] {
  position: static;
  left: auto;
  bottom: auto;
  transform: none;
  z-index: auto;
  width: 100%;
  max-width: 100%;
  margin: 10px 0 0;
  box-sizing: border-box;
}
#${ROOT_ID} .${NOTICE_BOX_CLASS} {
  margin: 0;
  box-shadow: 0 8px 28px rgba(74, 58, 40, 0.12);
}
#${ROOT_ID} .free-user-paid-feature-notice__body {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}
#${ROOT_ID} .free-user-paid-feature-notice__link {
  display: inline;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: #6b5344;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
#${ROOT_ID} .free-user-paid-feature-notice__link:hover,
#${ROOT_ID} .free-user-paid-feature-notice__link:focus-visible {
  color: #4a3a28;
}
`;
  document.head.appendChild(style);
}


/**
 * Auto-dismiss when the user moves on to another panel/control.
 *
 * The notice sits at Z.TOAST (40), above business panels (PANEL 15 / dialogs),
 * so if it is left alone and the user opens e.g. Quiet Together it covers the
 * panel text. Listeners are attached synchronously while the triggering event
 * is still dispatching, in the capture phase: that event has already passed
 * capture on document, so the click that *shows* the notice never dismisses it.
 * Later outside pointer presses / activation keys dismiss it; presses inside
 * the notice (e.g. the Support Yin link) are ignored.
 */
const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';
const ACTIVATION_KEYS = new Set(['Enter', ' ', 'Spacebar']);

/** @type {null | (() => void)} */
let detachAutoDismiss = null;

function isInsideNotice(target) {
  const root = document.getElementById(ROOT_ID);
  if (!root || !target) return false;
  return target === root || (typeof root.contains === 'function' && root.contains(target));
}

function isVisibleDialog(el) {
  if (!el || el.nodeType !== 1 || el.id === ROOT_ID) return false;
  if (el.hidden === true) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;
  if (el.hasAttribute?.('inert')) return false;
  try {
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
  } catch {
    /* ignore */
  }
  return true;
}

function collectVisibleDialogs() {
  const set = new Set();
  if (typeof document.querySelectorAll !== 'function') return set;
  for (const el of document.querySelectorAll(DIALOG_SELECTOR)) {
    if (isVisibleDialog(el)) set.add(el);
  }
  return set;
}

function detachAutoDismissListeners() {
  if (!detachAutoDismiss) return;
  const fn = detachAutoDismiss;
  detachAutoDismiss = null;
  try {
    fn();
  } catch {
    /* ignore */
  }
}

function attachAutoDismissListeners() {
  detachAutoDismissListeners();
  const doc = document;

  const onPointerDown = (ev) => {
    if (!doc.getElementById(ROOT_ID)) return;
    if (isInsideNotice(ev.target)) return;
    hideFreeUserPaidFeatureNotice();
  };
  const onKeyDown = (ev) => {
    if (!ACTIVATION_KEYS.has(ev.key)) return;
    if (!doc.getElementById(ROOT_ID)) return;
    if (isInsideNotice(ev.target)) return;
    hideFreeUserPaidFeatureNotice();
  };
  doc.addEventListener('pointerdown', onPointerDown, true);
  doc.addEventListener('keydown', onKeyDown, true);

  // Panels opened without a pointer/key gesture (programmatic open): dismiss
  // when a dialog that was not visible at baseline becomes visible.
  /** @type {MutationObserver | null} */
  let observer = null;
  const baselineTimer = setTimeout(() => {
    if (!doc.getElementById(ROOT_ID)) return;
    if (typeof MutationObserver !== 'function' || !doc.body) return;
    const baseline = collectVisibleDialogs();
    observer = new MutationObserver(() => {
      if (!doc.getElementById(ROOT_ID)) return;
      for (const el of collectVisibleDialogs()) {
        if (!baseline.has(el)) {
          hideFreeUserPaidFeatureNotice();
          return;
        }
      }
      // Forget dialogs that closed so reopening one counts as newly opened.
      for (const el of baseline) {
        if (!isVisibleDialog(el)) baseline.delete(el);
      }
    });
    observer.observe(doc.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'style', 'class', 'inert']
    });
  }, 0);

  detachAutoDismiss = () => {
    clearTimeout(baselineTimer);
    doc.removeEventListener('pointerdown', onPointerDown, true);
    doc.removeEventListener('keydown', onKeyDown, true);
    observer?.disconnect();
    observer = null;
  };
}

const MY_PRACTICES_PANEL_ID = 'custom-rituals-library-panel';
export const FREE_USER_PAID_FEATURE_NOTICE_INLINE_PLACEMENT = 'my-practices-inline';

/**
 * The open My Practices panel, if the notice would otherwise land on its
 * bottom list actions. Null when the panel is closed / fading out.
 * @returns {HTMLElement | null}
 */
function findOpenMyPracticesPanel() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
    return null;
  }
  const panel = document.getElementById(MY_PRACTICES_PANEL_ID);
  if (!panel || panel.hidden === true) return null;
  const classes = String(panel.className || '').split(/\s+/);
  if (!classes.includes('is-visible')) return null;
  if (panel.getAttribute?.('aria-hidden') === 'true') return null;
  return panel;
}

/**
 * Dock the notice into the My Practices header (in flow, above the list) when
 * that panel is open; otherwise keep the default body toast placement.
 * @param {HTMLElement} root
 * @param {HTMLElement} host
 */
function mountNotice(root, host) {
  const panel = findOpenMyPracticesPanel();
  if (panel) {
    const header =
      typeof panel.querySelector === 'function'
        ? panel.querySelector('.custom-rituals-library-panel__header')
        : null;
    root.dataset.placement = FREE_USER_PAID_FEATURE_NOTICE_INLINE_PLACEMENT;
    (header || panel).appendChild(root);
    return;
  }
  delete root.dataset.placement;
  host.appendChild(root);
}

/** @type {ReturnType<typeof setTimeout> | null} */
let hideTimer = null;
/** @type {null | (() => void)} */
let unsubLocale = null;

export function hideFreeUserPaidFeatureNotice() {
  detachAutoDismissListeners();
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (unsubLocale) {
    try {
      unsubLocale();
    } catch {
      /* ignore */
    }
    unsubLocale = null;
  }
  const el =
    typeof document !== 'undefined' ? document.getElementById(ROOT_ID) : null;
  el?.remove();
}

/**
 * @param {HTMLElement} root
 */
function paintNotice(root) {
  // Locale keys: zh slice mirrors en so t() already returns English on zh UI.
  void resolveFreeUserPaidFeatureNoticeLocale();
  const lead = t('FREE_USER_PAID_FEATURE_NOTICE_LEAD');
  const click = t('FREE_USER_PAID_FEATURE_NOTICE_CLICK');
  const linkLabel = t('FREE_USER_PAID_FEATURE_NOTICE_LINK');

  let box = root.querySelector(`.${NOTICE_BOX_CLASS}`);
  if (!(box instanceof HTMLElement)) {
    box = document.createElement('div');
    root.appendChild(box);
  }
  box.className = `${NOTICE_BOX_CLASS} ${NOTICE_TONE_CLASSES.info}`;
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');

  const body = document.createElement('p');
  body.className = 'free-user-paid-feature-notice__body';
  body.append(document.createTextNode(`${lead} ${click} `));

  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'free-user-paid-feature-notice__link';
  link.dataset.testid = FREE_USER_PAID_FEATURE_NOTICE_LINK_TESTID;
  link.textContent = linkLabel;
  link.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    hideFreeUserPaidFeatureNotice();
    openSupportYinFromNotice();
  });
  body.appendChild(link);
  box.replaceChildren(body);
}

/**
 * @param {{ visibleMs?: number, host?: HTMLElement | null }} [opts]
 * @returns {HTMLElement | null}
 */
export function showFreeUserPaidFeatureNotice(opts = {}) {
  if (typeof document === 'undefined') return null;
  injectStyles();
  hideFreeUserPaidFeatureNotice();

  const host = opts.host || document.body;
  if (!host) return null;

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.dataset.testid = FREE_USER_PAID_FEATURE_NOTICE_TESTID;
  paintNotice(root);
  mountNotice(root, host);

  unsubLocale = onLocaleChange(() => {
    if (document.getElementById(ROOT_ID)) paintNotice(root);
  });

  attachAutoDismissListeners();

  const ms = opts.visibleMs ?? DEFAULT_VISIBLE_MS;
  if (ms > 0) {
    hideTimer = setTimeout(() => hideFreeUserPaidFeatureNotice(), ms);
  }
  return root;
}
