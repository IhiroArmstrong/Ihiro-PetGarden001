/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2e — opens the private Quiet Wisdom collection from the portfolio
 * preview or the Quiet Wisdom Card modal.
 */

import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import {
  deleteQuietWisdomSessionCard,
  readQuietWisdomSessionCards
} from '../core/quietWisdomCards/quietWisdomCollectionSession.js';
import { createQuietWisdomCollectionPanelUI } from './QuietWisdomCollectionPanelUI.js';
import { onLocaleChange } from '../locales/i18n.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/quiet-wisdom-collection-entry.json' with { type: 'json' };

export const QUIET_WISDOM_COLLECTION_ENTRY_ID = 'ft-quiet-wisdom-collection-entry';
const STYLE_ID = QUIET_WISDOM_COLLECTION_ENTRY_ID + '-style';
const E = '#' + QUIET_WISDOM_COLLECTION_ENTRY_ID;

/** @param {'VIEW' | 'WRITE' | 'SESSION' | 'UNAVAILABLE'} key @param {string} [locale] */
export function quietWisdomEntryText(key, locale = 'en') {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  return slice[lang]['QUIET_WISDOM_ENTRY_' + key] || slice.en['QUIET_WISDOM_ENTRY_' + key];
}

export const QUIET_WISDOM_COLLECTION_ENTRY_STYLE_TEXT = `
.ft-quiet-wisdom-entry-actions {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin: 8px 0 12px;
}
.ft-quiet-wisdom-entry-status {
  margin: 0; font-size: 13px; line-height: 1.5; color: #6b5744;
  word-break: normal; overflow-wrap: break-word;
}
.ft-quiet-wisdom-entry-status:empty { margin: 0; }
.ft-quiet-wisdom-entry-actions button,
${E} .ft-quiet-wisdom-entry-bar button {
  appearance: none; -webkit-appearance: none; font-family: inherit;
  font-size: 14px; font-weight: 500; line-height: 1.4; min-height: 36px;
  padding: 7px 16px; border-radius: 999px; cursor: pointer; max-width: 100%;
}
.ft-quiet-wisdom-entry-actions .ft-quiet-wisdom-entry-secondary,
${E} .ft-quiet-wisdom-entry-bar .ft-quiet-wisdom-entry-secondary {
  background: ${SECONDARY_BTN_BG}; color: ${SECONDARY_BTN_TEXT};
  border: 1px solid ${SECONDARY_BTN_BORDER};
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
}
.ft-quiet-wisdom-entry-actions .ft-quiet-wisdom-entry-secondary:hover:not(:disabled),
${E} .ft-quiet-wisdom-entry-bar .ft-quiet-wisdom-entry-secondary:hover:not(:disabled) {
  background: ${SECONDARY_BTN_BG_HOVER};
}
.ft-quiet-wisdom-entry-actions .ft-quiet-wisdom-entry-primary,
${E} .ft-quiet-wisdom-entry-bar .ft-quiet-wisdom-entry-primary {
  background: ${PRIMARY_BTN_BG}; color: ${PRIMARY_BTN_TEXT};
  border: 1px solid ${PRIMARY_BTN_BORDER}; font-weight: 600;
}
.ft-quiet-wisdom-entry-actions .ft-quiet-wisdom-entry-primary:hover:not(:disabled),
${E} .ft-quiet-wisdom-entry-bar .ft-quiet-wisdom-entry-primary:hover:not(:disabled) {
  background: ${PRIMARY_BTN_BG_HOVER};
}
.ft-quiet-wisdom-entry-actions button:focus-visible,
${E} button:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 2px; }
${E} {
  position: absolute; inset: 0; width: 100vw; height: 100dvh;
  display: flex; align-items: center; justify-content: center;
  padding: 16px; box-sizing: border-box;
  background: rgba(92, 67, 48, 0.16);
}
${E} .ft-quiet-wisdom-entry-content {
  width: min(880px, 100%); max-height: 100%; overflow-y: auto;
  display: flex; flex-direction: column; gap: 8px; box-sizing: border-box;
}
${E} .ft-quiet-wisdom-entry-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 8px; padding: 10px 16px; border-radius: 16px;
  background: rgba(255, 252, 245, 0.94);
  backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(165, 130, 86, 0.26);
}
${E} .qwc-panel { max-height: calc(100dvh - 110px); }
.ft-quiet-wisdom-entry-actions:lang(ja),
.ft-quiet-wisdom-entry-actions:lang(ja) button,
${E}:lang(ja), ${E}:lang(ja) button, ${E}:lang(ja) .ft-quiet-wisdom-entry-status {
  word-break: normal; word-break: auto-phrase; line-break: strict; overflow-wrap: normal;
}
`;

/** @param {any} doc */
export function ensureQuietWisdomEntryStyles(doc) {
  if (!doc || doc.getElementById?.(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = QUIET_WISDOM_COLLECTION_ENTRY_STYLE_TEXT;
  (doc.head || doc.body).appendChild(style);
}

/** @param {any} node @param {any[]} [out] @returns {any[]} */
function enabledButtons(node, out = []) {
  for (const child of Array.from(node?.children || /** @type {any} */ ([]))) {
    const el = /** @type {any} */ (child);
    if (String(el.tagName).toUpperCase() === 'BUTTON' && !el.disabled && !el.hidden) out.push(el);
    enabledButtons(el, out);
  }
  return out;
}

/** @type {any} */
let activeEntry = null;

/**
 * @param {{
 *   doc: any,
 *   store?: any,
 *   locale?: string | (() => string),
 *   onChanged?: () => void,
 *   onClose?: () => void,
 *   onWrite?: (entry: any) => any
 * }} options
 */
export function openQuietWisdomCollectionEntry(options) {
  const doc = options?.doc;
  if (!doc?.body) return null;
  activeEntry?.close();
  ensureQuietWisdomEntryStyles(doc);
  const locale = () => {
    try {
      const value = typeof options.locale === 'function' ? options.locale() : options.locale;
      return value || 'en';
    } catch {
      return 'en';
    }
  };
  const previousFocus = doc.activeElement || null;
  const overlay = doc.createElement('div');
  overlay.id = QUIET_WISDOM_COLLECTION_ENTRY_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', quietWisdomEntryText('VIEW', locale()));
  overlay.style.zIndex = String(Z.SUPPORT_MODAL);

  const content = doc.createElement('div');
  content.className = 'ft-quiet-wisdom-entry-content';
  const bar = doc.createElement('div');
  bar.className = 'ft-quiet-wisdom-entry-bar';
  const session = doc.createElement('p');
  session.className = 'ft-quiet-wisdom-entry-status';
  session.dataset.testid = 'quiet-wisdom-entry-session';
  bar.appendChild(session);
  content.appendChild(bar);
  const mount = doc.createElement('div');
  content.appendChild(mount);
  overlay.appendChild(content);
  doc.body.appendChild(overlay);

  let closed = false;
  /** @type {any} */
  let panel = null;
  let popEscape = () => {};
  let unsubscribe = () => {};
  /** @type {any} */
  let child = null;

  const notify = (/** @type {(() => void) | undefined} */ fn) => {
    try { fn?.(); } catch { /* Keep the collection usable. */ }
  };

  /** @param {boolean} restoreFocus @param {boolean} callClose */
  const finish = (restoreFocus, callClose) => {
    if (closed) return;
    closed = true;
    popEscape();
    notify(unsubscribe);
    const nested = child;
    child = null;
    try { nested?.close?.(); } catch { /* ignore */ }
    try { panel?.destroy(); } catch { /* ignore */ }
    overlay.remove();
    if (activeEntry === handle) activeEntry = null;
    if (restoreFocus) {
      try {
        if (previousFocus && previousFocus !== doc.body && previousFocus.isConnected !== false) {
          previousFocus.focus?.({ preventScroll: true });
        }
      } catch { /* ignore */ }
    }
    notify(options.onChanged);
    if (callClose) notify(options.onClose);
  };

  let writeButton = null;
  if (typeof options.onWrite === 'function') {
    writeButton = doc.createElement('button');
    writeButton.type = 'button';
    writeButton.className = 'ft-quiet-wisdom-entry-primary';
    writeButton.dataset.testid = 'quiet-wisdom-entry-write';
    writeButton.addEventListener('click', () => {
      if (closed) return;
      try {
        child = options.onWrite?.(handle) || null;
      } catch {
        child = null;
      }
    });
    bar.appendChild(writeButton);
  }

  const refreshTexts = () => {
    if (closed) return;
    overlay.setAttribute('lang', locale());
    overlay.setAttribute('aria-label', quietWisdomEntryText('VIEW', locale()));
    session.textContent = quietWisdomEntryText('SESSION', locale());
    if (writeButton) writeButton.textContent = quietWisdomEntryText('WRITE', locale());
    panel?.setLocale(locale());
  };

  const handle = {
    root: overlay,
    close() {
      if (closed) return;
      // Let the panel clear itself and invoke onClose.
      if (panel && !panel.isClosed()) panel.close();
      else finish(true, true);
    },
    destroy() {
      finish(false, false);
    },
    refresh() {
      if (!closed && panel) return panel.refresh();
      return Promise.resolve();
    },
    isCollectionOpen: () => !closed
  };

  try {
    panel = createQuietWisdomCollectionPanelUI(mount, {
      document: doc,
      locale,
      readCollection: () => readQuietWisdomSessionCards(options.store, locale()),
      onDelete: async (id) => {
        if (closed) return { ok: false, reason: 'unavailable' };
        const result = await deleteQuietWisdomSessionCard(options.store, id);
        notify(options.onChanged);
        return result;
      },
      onClose: () => finish(true, true)
    });
  } catch {
    closed = true;
    overlay.remove();
    return null;
  }

  activeEntry = handle;
  try {
    ensureOverlayEscapeListener();
    popEscape = pushOverlayEscapeLayer({
      id: QUIET_WISDOM_COLLECTION_ENTRY_ID,
      dismiss: () => handle.close()
    });
    unsubscribe = onLocaleChange(() => refreshTexts()) ?? (() => {});
  } catch {
    /* The collection can still be closed with its own button. */
  }

  overlay.addEventListener('click', (/** @type {any} */ event) => {
    if (event?.target === overlay) handle.close();
  });
  overlay.addEventListener('keydown', (/** @type {any} */ event) => {
    if (event?.key !== 'Tab') return;
    const items = enabledButtons(overlay);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (doc.activeElement === first || !items.includes(doc.activeElement))) {
      event.preventDefault?.();
      last.focus();
    } else if (!event.shiftKey && (doc.activeElement === last || !items.includes(doc.activeElement))) {
      event.preventDefault?.();
      first.focus();
    }
  });

  refreshTexts();
  try {
    const closeButton = enabledButtons(overlay).find((b) => b.getAttribute('data-action') === 'close');
    closeButton?.focus?.({ preventScroll: true });
  } catch { /* ignore */ }
  return handle;
}
