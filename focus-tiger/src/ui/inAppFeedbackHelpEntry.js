/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #28b — calm "Send feedback" entry at the bottom of the Help Center topic index.
 * Wired from HelpCenterUI's constructor with one call (same pattern as the
 * legacy backup help entry). Shown only on the index view, never inside an article.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { InAppFeedbackModalUI } from './InAppFeedbackModalUI.js';

export const IN_APP_FEEDBACK_HELP_ENTRY_TESTID = 'help-center-feedback-entry';
const STYLE_ID = 'help-center-feedback-entry-styles-v1';

/**
 * @param {any} ui HelpCenterUI instance
 * @param {{ modalFactory?: (mount: HTMLElement) => any }} [options]
 */
export function attachInAppFeedbackHelpEntry(ui, options = {}) {
  if (!ui?.root) return null;
  if (ui._inAppFeedbackEntry) return ui._inAppFeedbackEntry;
  const doc = globalThis.document;
  const mount = ui.root.parentNode ?? doc.body;

  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'help-center__feedback-entry';
  btn.dataset.testid = IN_APP_FEEDBACK_HELP_ENTRY_TESTID;

  let modal = null;
  const ensureModal = () => {
    if (modal) return modal;
    modal = options.modalFactory
      ? options.modalFactory(mount)
      : new InAppFeedbackModalUI(mount);
    return modal;
  };

  btn.addEventListener('click', () => {
    btn.focus?.({ preventScroll: true });
    ensureModal().open();
  });

  const sync = () => {
    btn.textContent = t('IN_APP_FEEDBACK_ENTRY');
    // Index view only: the article element is hidden there. Also hide while the
    // legacy backup article is shown (it reuses the article element).
    const legacy = Boolean(ui.articleEl?.dataset?.legacyBackup);
    const onIndex = Boolean(ui.isOpen?.()) && ui.articleEl?.hidden !== false && !ui._activeArticleId;
    btn.hidden = !(onIndex && !legacy);
  };

  ui.root.append(btn);

  const style = doc.getElementById?.(STYLE_ID) ? null : doc.createElement('style');
  if (style) {
    style.id = STYLE_ID;
    style.textContent = `
      .help-center__feedback-entry {
        display: block;
        width: 100%;
        margin: 12px 0 0;
        padding: 9px 8px;
        border: none;
        border-top: 1px solid rgba(139, 115, 85, 0.14);
        border-radius: 0 0 10px 10px;
        background: transparent;
        font: inherit;
        font-size: 0.86rem;
        color: inherit;
        opacity: 0.78;
        text-align: center;
        cursor: pointer;
      }
      .help-center__feedback-entry:hover { opacity: 1; background: rgba(255, 252, 245, 0.5); }
      .help-center__feedback-entry[hidden] { display: none; }
    `;
    doc.head.append(style);
  }

  for (const name of ['_render', '_showIndex', 'open', 'close', '_openArticle']) {
    if (typeof ui[name] !== 'function') continue;
    const orig = ui[name].bind(ui);
    ui[name] = (...args) => {
      const out = orig(...args);
      sync();
      return out;
    };
  }
  const localeOff = onLocaleChange(() => sync());
  const origDestroy = typeof ui.destroy === 'function' ? ui.destroy.bind(ui) : null;
  if (origDestroy) {
    ui.destroy = (...args) => {
      localeOff?.();
      modal?.destroy?.();
      return origDestroy(...args);
    };
  }
  sync();

  ui._inAppFeedbackEntry = {
    button: btn,
    getModal: () => modal,
    open: () => ensureModal().open(),
    sync
  };
  return ui._inAppFeedbackEntry;
}
