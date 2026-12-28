/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T140 · Completion-surface entry for the keepsake postcard.
 *
 * A restrained warm-cream frosted-glass secondary button shown on the
 * post-session completion landing (Reflection Daily Wisdom hold). Clicking it
 * opens the postcard preview / export sheet, free for every user.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  T140_POSTCARD_SECONDARY_BUTTON_CSS,
  openQuietRoomPostcardSheet,
  t140PostcardText
} from './quietRoomPostcardSheet.js';

export { T140_POSTCARD_SECONDARY_BUTTON_CSS, t140PostcardText };

/**
 * @param {HTMLElement} root Reflection card root
 * @param {{
 *   source?: string,
 *   getContext?: () => Record<string, unknown>,
 *   openSheet?: typeof openQuietRoomPostcardSheet,
 *   doc?: Document
 * }} [opts]
 * @returns {{ host: HTMLElement, button: HTMLButtonElement, refresh: () => void, destroy: () => void } | null}
 */
export function mountT140CompletionPostcardEntry(root, opts = {}) {
  const doc = opts.doc ?? root?.ownerDocument ?? (typeof document !== 'undefined' ? document : null);
  if (!root || !doc || typeof doc.createElement !== 'function') return null;

  const host = doc.createElement('div');
  host.dataset.testid = 'completion-postcard-entry-host';
  host.hidden = true;
  host.style.cssText = ['margin-top:12px', 'display:flex', 'justify-content:center'].join(';');

  const button = doc.createElement('button');
  button.type = 'button';
  button.dataset.testid = 'completion-postcard-entry';
  button.dataset.secondaryStyle = 'warm-cream-glass';
  button.style.cssText = T140_POSTCARD_SECONDARY_BUTTON_CSS + ';max-width:100%';
  host.appendChild(button);
  root.appendChild(host);

  const refresh = () => {
    let loc = 'en';
    try {
      loc = getLocale();
    } catch {
      loc = 'en';
    }
    const label = t140PostcardText('T140_POSTCARD_SAVE_KEEPSAKE', loc);
    button.textContent = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('lang', loc);
  };
  refresh();

  let unsubscribe = () => {};
  try {
    unsubscribe = onLocaleChange(() => refresh()) ?? (() => {});
  } catch {
    unsubscribe = () => {};
  }

  button.addEventListener('click', () => {
    let context = {};
    try {
      context = opts.getContext?.() ?? {};
    } catch {
      context = {};
    }
    const open = opts.openSheet ?? openQuietRoomPostcardSheet;
    open({ context: { source: opts.source ?? 'reflection-completion', ...context } });
  });

  return {
    host,
    button,
    refresh,
    destroy() {
      try {
        unsubscribe?.();
      } catch {
        /* ignore */
      }
      host.remove?.();
    }
  };
}

/**
 * Show the entry only on the completion landing.
 * @param {{ host: HTMLElement, button: HTMLButtonElement } | null} mount
 * @param {{ visible: boolean }} opts
 */
export function syncT140CompletionPostcardEntry(mount, { visible }) {
  if (!mount) return;
  const show = visible === true;
  mount.host.hidden = !show;
  mount.host.style.display = show ? 'flex' : 'none';
  mount.button.hidden = !show;
}
