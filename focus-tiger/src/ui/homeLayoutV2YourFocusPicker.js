/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Your Focus block + five-stage picker for the Home v2 Where card
 * and the Growth detail overlay. Not a glass-card deck member.
 */

import {
  GROWTH_JOURNEY_STAGES,
  readGrowthJourneyFocusStage,
  writeGrowthJourneyFocusStage
} from '../core/growthJourneyStage.js';
import { t } from '../locales/i18n.js';

export const YOUR_FOCUS_ROOT_ID = 'ft-home-v2-your-focus';
export const YOUR_FOCUS_PICKER_ID = 'ft-home-v2-your-focus-picker';
const STYLE_ID = 'ft-home-v2-your-focus-styles';

function liveStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** @type {((stage: string | null) => void) | null} */
let onPicked = null;
/** @type {((event: KeyboardEvent) => void) | null} */
let onDocKey = null;
/** @type {((event: Event) => void) | null} */
let onDocPointer = null;

/**
 * @param {Document} [doc]
 */
function injectStyles(doc = document) {
  if (!doc?.head || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .ft-your-focus-root {
      position: relative;
      flex: 0 0 auto;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid rgba(139, 115, 85, 0.18);
    }
    .ft-your-focus-root .ft-your-focus-kicker {
      margin: 0 0 4px;
      font-size: 0.68rem;
      font-weight: 650;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.62);
    }
    .ft-your-focus-root .ft-your-focus-summary {
      display: block;
      width: 100%;
      margin: 0;
      padding: 6px 0;
      border: 0;
      background: transparent;
      text-align: left;
      cursor: pointer;
      color: rgba(74, 58, 40, 0.88);
      font: inherit;
    }
    .ft-your-focus-root .ft-your-focus-summary:focus-visible {
      outline: 2px solid rgba(138, 106, 61, 0.55);
      outline-offset: 2px;
    }
    .ft-your-focus-root .ft-your-focus-prompt {
      margin: 0;
      font-size: 0.82rem;
      line-height: 1.4;
      font-weight: 500;
    }
    .ft-your-focus-root .ft-your-focus-current-title {
      display: block;
      font-size: 0.92rem;
      font-weight: 650;
    }
    .ft-your-focus-root .ft-your-focus-current-sub {
      display: block;
      margin-top: 2px;
      font-size: 0.72rem;
      color: rgba(74, 58, 40, 0.68);
    }
    /* Selected stage lifestyle blurb stays on the summary. Wraps inside the
       left column; the root stays flex:0 0 auto so the card scroll is unchanged. */
    .ft-your-focus-root .ft-your-focus-current-blurb {
      display: block;
      margin-top: 4px;
      max-width: 100%;
      font-size: 0.74rem;
      line-height: 1.35;
      font-weight: 400;
      color: rgba(74, 58, 40, 0.78);
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .ft-your-focus-picker {
      display: none;
      margin-top: 8px;
      padding: 8px;
      border-radius: 12px;
      background: rgba(255, 252, 245, 0.96);
      border: 1px solid rgba(139, 115, 85, 0.22);
      box-shadow: 0 8px 24px rgba(74, 58, 40, 0.12);
    }
    .ft-your-focus-root.is-open .ft-your-focus-picker {
      display: block;
    }
    /* T49 P2-1: opening the picker makes it taller than the Where card scroll
       viewport, so revealYourFocusPicker scrolls the card until the picker's
       bottom is visible. That pushes the summary up past the viewport top and
       the scroll edge slices it mid-line, leaving only its tail ("anytime.")
       showing right under the WHERE YOU ARE title. While the picker is open the
       summary is not painted (visibility keeps its box, so layout and scroll
       position are unchanged and the summary button stays the aria-expanded
       toggle); closing restores it fully. */
    .ft-your-focus-root.is-open .ft-your-focus-summary {
      visibility: hidden;
    }
    .ft-your-focus-picker button[data-focus-stage] {
      display: block;
      width: 100%;
      margin: 0;
      padding: 8px 10px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      text-align: left;
      cursor: pointer;
      color: inherit;
      font: inherit;
    }
    .ft-your-focus-picker button[data-focus-stage]:hover,
    .ft-your-focus-picker button[data-focus-stage]:focus-visible {
      background: rgba(138, 106, 61, 0.1);
    }
    .ft-your-focus-picker button[data-focus-stage].is-current {
      background: rgba(138, 106, 61, 0.16);
    }
    .ft-your-focus-picker .ft-your-focus-title {
      font-size: 0.86rem;
      font-weight: 650;
    }
    .ft-your-focus-picker .ft-your-focus-sub {
      display: block;
      font-size: 0.7rem;
      color: rgba(74, 58, 40, 0.62);
    }
    .ft-your-focus-picker .ft-your-focus-blurb {
      display: block;
      margin-top: 2px;
      font-size: 0.74rem;
      line-height: 1.35;
      color: rgba(74, 58, 40, 0.82);
    }
  `;
  doc.head.appendChild(style);
}

/**
 * @param {HTMLElement} root
 * @param {boolean} open
 */
function setOpen(root, open) {
  root.classList.toggle('is-open', open);
  const picker = root.querySelector('.ft-your-focus-picker');
  if (picker) picker.hidden = !open;
  const summary = root.querySelector('.ft-your-focus-summary');
  if (summary) summary.setAttribute('aria-expanded', open ? 'true' : 'false');
}

/**
 * R1-S10b P3: at 1280x800 the left Where card scroll ends around the third
 * stage, so Steady / Integrated stay below the fold when the picker opens.
 * Scroll the opened picker into its scroll container (guarded for DOM stubs
 * without scrollIntoView; honours prefers-reduced-motion).
 *
 * @param {HTMLElement} root
 */
export function revealYourFocusPicker(root) {
  const picker = root?.querySelector?.('.ft-your-focus-picker');
  if (!picker || typeof picker.scrollIntoView !== 'function') return false;
  let reduce = false;
  try {
    const win = picker.ownerDocument?.defaultView ?? globalThis;
    reduce = win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
  } catch {
    reduce = false;
  }
  try {
    picker.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: reduce ? 'auto' : 'smooth'
    });
    return true;
  } catch {
    try {
      picker.scrollIntoView(false);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * @param {HTMLElement} root
 */
function closePicker(root) {
  setOpen(root, false);
}

/**
 * @param {Document} doc
 * @param {HTMLElement} root
 */
function bindDismiss(doc) {
  if (onDocKey) return;
  onDocKey = (event) => {
    if (event.key !== 'Escape') return;
    const open = doc.querySelectorAll('.ft-your-focus-root.is-open');
    if (!open.length) return;
    event.preventDefault();
    open.forEach((node) => closePicker(node));
  };
  onDocPointer = (event) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    doc.querySelectorAll('.ft-your-focus-root.is-open').forEach((node) => {
      if (!node.contains(target)) closePicker(node);
    });
  };
  doc.addEventListener('keydown', onDocKey);
  doc.addEventListener('pointerdown', onDocPointer, true);
}

/**
 * @param {(key: string) => string} translate
 * @param {string | null} focusStage
 */
function summaryHtml(translate, focusStage) {
  if (!focusStage) {
    return `<span class="ft-your-focus-prompt">${translate('YOUR_FOCUS_PROMPT')}</span>`;
  }
  const title = translate(`GROWTH_JOURNEY_FOCUS_TITLE_${focusStage.toUpperCase()}`);
  const sub = translate(`GROWTH_JOURNEY_FOCUS_SUB_${focusStage.toUpperCase()}`);
  const blurb = translate(`GROWTH_JOURNEY_FOCUS_BLURB_${focusStage.toUpperCase()}`);
  const blurbHtml =
    typeof blurb === 'string' && blurb.trim() && !blurb.startsWith('GROWTH_JOURNEY_FOCUS_BLURB_')
      ? `<span class="ft-your-focus-current-blurb">${blurb}</span>`
      : '';
  return `<span class="ft-your-focus-current-title">${title}</span><span class="ft-your-focus-current-sub">${sub}</span>${blurbHtml}`;
}

/**
 * @param {HTMLElement} root
 * @param {Storage | null | undefined} storage
 * @param {(key: string) => string} translate
 */
export function paintHomeLayoutV2YourFocus(
  root,
  storage,
  translate = t
) {
  if (!root) return;
  const focusStage = readGrowthJourneyFocusStage(storage);
  const kicker = root.querySelector('.ft-your-focus-kicker');
  if (kicker) kicker.textContent = translate('YOUR_FOCUS_HEADING');
  const summary = root.querySelector('.ft-your-focus-summary');
  if (summary) {
    summary.innerHTML = summaryHtml(translate, focusStage);
    summary.setAttribute(
      'aria-label',
      focusStage
        ? `${translate('YOUR_FOCUS_HEADING')}: ${translate(`GROWTH_JOURNEY_FOCUS_TITLE_${focusStage.toUpperCase()}`)}`
        : translate('YOUR_FOCUS_OPEN')
    );
  }
  const buttons = root.querySelectorAll('button[data-focus-stage]');
  buttons.forEach((btn) => {
    const id = btn.getAttribute('data-focus-stage') || '';
    const current = id === focusStage;
    btn.classList.toggle('is-current', current);
    const title = btn.querySelector('.ft-your-focus-title');
    const sub = btn.querySelector('.ft-your-focus-sub');
    const blurb = btn.querySelector('.ft-your-focus-blurb');
    const key = id.toUpperCase();
    if (title) title.textContent = translate(`GROWTH_JOURNEY_FOCUS_TITLE_${key}`);
    if (sub) sub.textContent = translate(`GROWTH_JOURNEY_FOCUS_SUB_${key}`);
    if (blurb) blurb.textContent = translate(`GROWTH_JOURNEY_FOCUS_BLURB_${key}`);
  });
}

/**
 * @param {HTMLElement} host
 * @param {{
 *   getStorage?: () => Storage | null,
 *   translate?: (key: string) => string,
 *   onChange?: (stage: string | null) => void,
 *   doc?: Document
 * }} [opts]
 * @returns {HTMLElement | null}
 */
export function mountHomeLayoutV2YourFocus(host, opts = {}) {
  if (!host || typeof host.appendChild !== 'function') return null;
  const doc = opts.doc || host.ownerDocument || document;
  const translate = opts.translate || t;
  const storageOf = opts.getStorage || liveStorage;
  injectStyles(doc);
  onPicked = opts.onChange || null;

  let root = host.querySelector?.('.ft-your-focus-root');
  if (!(root instanceof HTMLElement)) {
    root = doc.createElement('div');
    root.className = 'ft-your-focus-root';
    const isDetail = host.dataset?.testid === 'growth-journey-detail-your-focus';
    const pickerId = isDetail
      ? `${YOUR_FOCUS_PICKER_ID}-detail`
      : YOUR_FOCUS_PICKER_ID;
    root.id = isDetail ? `${YOUR_FOCUS_ROOT_ID}-detail` : YOUR_FOCUS_ROOT_ID;
    root.dataset.testid = YOUR_FOCUS_ROOT_ID;
    const kicker = doc.createElement('p');
    kicker.className = 'ft-your-focus-kicker';
    const summary = doc.createElement('button');
    summary.type = 'button';
    summary.className = 'ft-your-focus-summary';
    summary.setAttribute('aria-expanded', 'false');
    summary.setAttribute('aria-controls', pickerId);
    summary.dataset.testid = 'ft-home-v2-your-focus-open';
    const picker = doc.createElement('div');
    picker.id = pickerId;
    picker.className = 'ft-your-focus-picker';
    picker.hidden = true;
    picker.setAttribute('role', 'listbox');
    picker.dataset.testid = YOUR_FOCUS_PICKER_ID;
    for (const id of GROWTH_JOURNEY_STAGES) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'option');
      btn.dataset.focusStage = id;
      btn.dataset.testid = `ft-your-focus-option-${id}`;
      btn.innerHTML =
        '<span class="ft-your-focus-title"></span>' +
        '<span class="ft-your-focus-sub"></span>' +
        '<span class="ft-your-focus-blurb"></span>';
      picker.appendChild(btn);
    }
    root.append(kicker, summary, picker);
    host.appendChild(root);

    summary.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = !root.classList.contains('is-open');
      setOpen(root, willOpen);
      if (willOpen) {
        const reveal = () => {
          if (root.classList.contains('is-open')) revealYourFocusPicker(root);
        };
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(reveal);
        } else {
          reveal();
        }
      }
    });
    picker.addEventListener('click', (event) => {
      const btn = event.target?.closest?.('button[data-focus-stage]');
      if (!btn) return;
      event.stopPropagation();
      const id = btn.getAttribute('data-focus-stage');
      writeGrowthJourneyFocusStage(storageOf(), id);
      paintHomeLayoutV2YourFocus(root, storageOf(), translate);
      closePicker(root);
      onPicked?.(id);
    });
    bindDismiss(doc);
  }

  paintHomeLayoutV2YourFocus(root, storageOf(), translate);
  return root;
}

/** @returns {void} */
export function resetHomeLayoutV2YourFocusForTests() {
  onPicked = null;
  if (typeof document !== 'undefined') {
    if (onDocKey) document.removeEventListener('keydown', onDocKey);
    if (onDocPointer) {
      document.removeEventListener('pointerdown', onDocPointer, true);
    }
  }
  onDocKey = null;
  onDocPointer = null;
}
