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

/** @type {ReturnType<typeof setTimeout> | null} */
let hideTimer = null;
/** @type {null | (() => void)} */
let unsubLocale = null;

export function hideFreeUserPaidFeatureNotice() {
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
  host.appendChild(root);

  unsubLocale = onLocaleChange(() => {
    if (document.getElementById(ROOT_ID)) paintNotice(root);
  });

  const ms = opts.visibleMs ?? DEFAULT_VISIBLE_MS;
  if (ms > 0) {
    hideTimer = setTimeout(() => hideFreeUserPaidFeatureNotice(), ms);
  }
  return root;
}
