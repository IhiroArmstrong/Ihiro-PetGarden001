/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Gentle inline hint strip for Product Knife 2.
 * Rendered in normal document flow next to its host (never fixed positioning,
 * never a backdrop mask, spotlight or arrow, no z-index), so it cannot cover
 * the central start button or other controls.
 */

import { onLocaleChange } from '../locales/i18n.js';
import { steppedHintText } from './coldStartSteppedHintsCopy.js';

export const STEPPED_HINT_STRIP_CLASS = 'ft-cold-start-stepped-hint';
const STYLE_ID = 'ft-cold-start-stepped-hint-styles';

const CSS = `
.${STEPPED_HINT_STRIP_CLASS} {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  max-width: 420px;
  margin: 8px auto;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(255, 252, 245, 0.62);
  color: #3b3328;
  font-size: 13px;
  line-height: 1.45;
  box-sizing: border-box;
}
.${STEPPED_HINT_STRIP_CLASS}[hidden] { display: none; }
.${STEPPED_HINT_STRIP_CLASS} .ft-cssh-step { opacity: 0.7; font-size: 12px; }
.${STEPPED_HINT_STRIP_CLASS} .ft-cssh-text { flex: 1 1 200px; margin: 0; }
.${STEPPED_HINT_STRIP_CLASS} button {
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  text-decoration: underline;
  padding: 2px 4px;
}
`;

function ensureStyle(doc) {
  if (!doc || doc.getElementById?.(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (doc.head || doc.body)?.appendChild?.(style);
}

/**
 * Create a hint strip element (not yet attached).
 * @param {Document} doc
 * @param {{
 *   hintId: string,
 *   copyKey: string,
 *   step?: { n: number, total: number } | null,
 *   locale?: string,
 *   onDismiss?: (hintId: string) => void,
 *   onDontShowAgain?: (hintId: string) => void
 * }} opts
 */
export function createSteppedHintStrip(doc, opts) {
  ensureStyle(doc);
  const root = doc.createElement('div');
  root.className = STEPPED_HINT_STRIP_CLASS;
  root.dataset.testid = STEPPED_HINT_STRIP_CLASS;
  root.dataset.hintId = opts.hintId;
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');

  const stepEl = doc.createElement('span');
  stepEl.className = 'ft-cssh-step';
  const textEl = doc.createElement('p');
  textEl.className = 'ft-cssh-text';
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ft-cssh-dismiss';
  closeBtn.dataset.testid = 'ft-cssh-dismiss';
  const muteBtn = doc.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'ft-cssh-mute';
  muteBtn.dataset.testid = 'ft-cssh-mute';

  if (opts.step) root.appendChild(stepEl);
  root.appendChild(textEl);
  root.appendChild(closeBtn);
  root.appendChild(muteBtn);

  function render() {
    const locale = opts.locale;
    if (opts.step) {
      stepEl.textContent = steppedHintText('CSSH_STEP_OF', locale, {
        n: opts.step.n,
        total: opts.step.total
      });
    }
    textEl.textContent = steppedHintText(opts.copyKey, locale);
    closeBtn.textContent = steppedHintText('CSSH_DISMISS', locale);
    closeBtn.setAttribute('aria-label', steppedHintText('CSSH_DISMISS', locale));
    muteBtn.textContent = steppedHintText('CSSH_DONT_SHOW_AGAIN', locale);
  }
  render();

  closeBtn.addEventListener('click', () => opts.onDismiss?.(opts.hintId));
  muteBtn.addEventListener('click', () => opts.onDontShowAgain?.(opts.hintId));

  let unsubscribe = null;
  try {
    unsubscribe = onLocaleChange?.(() => render());
  } catch {
    unsubscribe = null;
  }

  return {
    root,
    render,
    setContent(next) {
      Object.assign(opts, next);
      render();
    },
    destroy() {
      if (typeof unsubscribe === 'function') unsubscribe();
      root.remove?.();
    }
  };
}
