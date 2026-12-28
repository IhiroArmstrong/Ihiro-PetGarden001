/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T143: lightweight iPhone Companion Waitlist footer link for the ⋯ menu.
 *
 * A subtle text link outside the menu's `data-proxy` rows, so the menu proxy
 * census is untouched. Opens the marketing-site waitlist strip
 * (`#iphone-companion-waitlist`) in a new tab; Electron routes window.open of
 * allowed https URLs to the system browser. No backend, no local state.
 */

import { t as defaultT, getLocale } from '../locales/i18n.js';

export const IPHONE_COMPANION_WAITLIST_URL = 'https://twinsology.com/#iphone-companion-waitlist';
export const IPHONE_COMPANION_WAITLIST_KEY = 'T143_IPHONE_COMPANION_WAITLIST_LINK';
export const IPHONE_COMPANION_WAITLIST_CLASS = 'ft-wide-more__waitlist-footer';
export const IPHONE_COMPANION_WAITLIST_LINK_CLASS = 'ft-wide-more__waitlist-link';
export const IPHONE_COMPANION_WAITLIST_TESTID = 'iphone-companion-waitlist-entry';
export const IPHONE_COMPANION_WAITLIST_STYLE_ID = 'iphone-companion-waitlist-styles';

export function iphoneCompanionWaitlistFooterCss() {
  return `
      .${IPHONE_COMPANION_WAITLIST_CLASS} {
        flex: 0 0 auto;
        margin: 8px 2px 0;
        padding-top: 8px;
        border-top: 1px solid rgba(139, 115, 85, 0.14);
        text-align: center;
        font-size: 12px;
        line-height: 1.5;
      }
      .${IPHONE_COMPANION_WAITLIST_CLASS}[hidden] {
        display: none !important;
      }
      .${IPHONE_COMPANION_WAITLIST_LINK_CLASS} {
        color: rgba(92, 70, 48, 0.66);
        text-decoration: none;
        cursor: pointer;
      }
      .${IPHONE_COMPANION_WAITLIST_LINK_CLASS}:hover,
      .${IPHONE_COMPANION_WAITLIST_LINK_CLASS}:focus-visible {
        color: rgba(92, 70, 48, 0.9);
        text-decoration: underline;
      }
      .${IPHONE_COMPANION_WAITLIST_CLASS}:lang(ja) {
        word-break: auto-phrase;
        line-break: strict;
      }
  `;
}

function ensureStyles(doc) {
  try {
    if (doc.getElementById?.(IPHONE_COMPANION_WAITLIST_STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = IPHONE_COMPANION_WAITLIST_STYLE_ID;
    style.textContent = iphoneCompanionWaitlistFooterCss();
    (doc.head ?? doc.body)?.appendChild(style);
  } catch {
    /* cosmetic */
  }
}

/**
 * Open the waitlist strip. Prefers the desktop `openExternal` bridge when
 * present, otherwise `window.open(..., '_blank', 'noopener,noreferrer')`.
 * @param {{ url?: string, open?: Function, desktopBridge?: object }} [opts]
 * @returns {boolean}
 */
export function openIphoneCompanionWaitlist(opts = {}) {
  const href = String(opts.url || IPHONE_COMPANION_WAITLIST_URL).trim();
  if (!/^https:\/\//.test(href)) return false;
  try {
    const bridge = opts.desktopBridge ?? globalThis.focusTigerDesktop;
    if (!opts.open && bridge && typeof bridge.openExternal === 'function') {
      Promise.resolve(bridge.openExternal(href)).catch(() => {});
      return true;
    }
    const open =
      typeof opts.open === 'function'
        ? opts.open
        : typeof globalThis.open === 'function'
          ? globalThis.open.bind(globalThis)
          : null;
    if (!open) return false;
    open(href, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}

/**
 * Create the footer element (not yet mounted).
 * @param {{ doc?: Document, t?: (key: string) => string, open?: Function, desktopBridge?: object }} [options]
 */
export function createIphoneCompanionWaitlistFooter(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const translate = typeof options.t === 'function' ? options.t : defaultT;
  ensureStyles(doc);
  const footer = doc.createElement('div');
  footer.className = IPHONE_COMPANION_WAITLIST_CLASS;
  footer.setAttribute('data-testid', IPHONE_COMPANION_WAITLIST_TESTID);
  footer.setAttribute('role', 'none');
  const link = doc.createElement('a');
  link.className = IPHONE_COMPANION_WAITLIST_LINK_CLASS;
  link.setAttribute('href', IPHONE_COMPANION_WAITLIST_URL);
  link.setAttribute('target', '_blank');
  link.setAttribute('rel', 'noopener noreferrer');
  footer.appendChild(link);

  function refresh(locale) {
    let lang = locale;
    if (!lang) {
      try {
        lang = getLocale();
      } catch {
        lang = undefined;
      }
    }
    if (lang) footer.setAttribute('lang', lang);
    link.textContent = String(translate(IPHONE_COMPANION_WAITLIST_KEY) ?? '');
  }

  link.addEventListener('click', (event) => {
    try {
      event?.preventDefault?.();
    } catch {
      /* ignore */
    }
    openIphoneCompanionWaitlist({ open: options.open, desktopBridge: options.desktopBridge });
  });

  refresh();
  return {
    element: footer,
    refresh,
    setVisible(visible) {
      footer.hidden = !visible;
    }
  };
}
