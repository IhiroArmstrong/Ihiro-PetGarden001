/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Hover / tap explanations for Home v2 bottom journey stage labels.
 * Wires once per list item; survives `textContent` repaints on the label.
 */

import { COMPANION_RHYTHM_MILESTONES } from '../core/growthJourneyStage.js';
import { t } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';

const TIP_ID = 'ft-home-v2-journey-stage-tip';
const WIRED_ATTR = 'data-journey-stage-tip-wired';
const INTERACTIVE_CLASS = 'ft-home-v2-journey-stage--interactive';
const PINNED_CLASS = 'is-tip-pinned';
const OPENING_ACTIVE_BODY_CLASS = 'ft-opening-stage-active';

/** @type {HTMLElement | null} */
let tipEl = null;
/** @type {HTMLElement | null} */
let pinnedLi = null;
/**
 * Cold-start "Skip" sits bottom-right, right on top of the "Long companion" stage.
 * After a pointer click on Skip the overlay disappears while the pointer stays put,
 * so the stage underneath becomes :hover and receives a synthetic mouseenter with no
 * pointer movement. That left the stage tip parked over the Practice log card on the
 * idle first screen. Hover tips stay suppressed from the moment the opening closes
 * until the pointer actually moves (or the user focuses / clicks a stage).
 */
let hoverSuppressedUntilPointerMove = false;
/** @type {WeakSet<object>} */
const openingWatchWiredDocs = new WeakSet();

/**
 * @param {string} stage
 * @returns {string}
 */
function explainKeyForStage(stage) {
  return `COMPANION_RHYTHM_EXPLAIN_${String(stage || '').toUpperCase()}`;
}

/**
 * @param {Document} doc
 * @returns {HTMLElement | null}
 */
function ensureTipElement(doc) {
  if (tipEl && tipEl.isConnected) return tipEl;
  tipEl = doc.getElementById(TIP_ID);
  if (tipEl) return tipEl;
  tipEl = doc.createElement('div');
  tipEl.id = TIP_ID;
  tipEl.className = 'ft-home-v2-journey-stage-tip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  doc.body?.appendChild(tipEl);
  return tipEl;
}

/**
 * @param {HTMLElement} li
 * @param {string} text
 * @param {Document} doc
 */
function showTipForLi(li, text, doc) {
  const tip = ensureTipElement(doc);
  if (!tip || !text) return;
  tip.textContent = text;
  tip.hidden = false;
  const rect = li.getBoundingClientRect();
  const margin = 8;
  // Measure after paint so translate(-50%) does not clip off the left edge on 375.
  tip.style.left = '0px';
  tip.style.top = `${Math.max(margin, rect.top - margin)}px`;
  tip.style.transform = 'translate(-50%, -100%)';
  const tipWidth = tip.getBoundingClientRect?.().width || tip.offsetWidth || 0;
  const centerX = rect.left + rect.width / 2;
  const half = Math.max(tipWidth / 2, 0);
  const minCenter = margin + half;
  const maxCenter =
    (typeof window !== 'undefined' ? window.innerWidth : 375) - margin - half;
  const clampedCenter = Math.min(
    Math.max(centerX, minCenter),
    Math.max(minCenter, maxCenter)
  );
  tip.style.left = `${clampedCenter}px`;
}

/**
 * @param {Document} doc
 */
function hideTip(doc, { force = false } = {}) {
  if (!force && pinnedLi) return;
  const tip = doc.getElementById(TIP_ID);
  if (tip) {
    tip.hidden = true;
    tip.textContent = '';
  }
  if (force && pinnedLi) {
    pinnedLi.classList?.remove(PINNED_CLASS);
    pinnedLi = null;
  }
}

/**
 * @param {HTMLElement} li
 * @param {(key: string) => string} translate
 * @param {Document} doc
 */
function openTipForStageLi(li, translate, doc) {
  const stage = li.dataset?.journeyStage;
  if (!stage) return;
  const text = translate(explainKeyForStage(stage));
  if (!text || text === explainKeyForStage(stage)) return;
  showTipForLi(li, text, doc);
}

/**
 * @param {HTMLElement} li
 * @param {(key: string) => string} translate
 * @param {Document} doc
 */
function pinTipForLi(li, translate, doc) {
  if (pinnedLi && pinnedLi !== li) {
    pinnedLi.classList?.remove(PINNED_CLASS);
  }
  pinnedLi = li;
  li.classList?.add(PINNED_CLASS);
  openTipForStageLi(li, translate, doc);
}

/**
 * @param {Document} doc
 * @param {(key: string) => string} [translate]
 */
export function ensureHomeLayoutV2JourneyStageTips(doc = document, translate = t) {
  if (!doc?.querySelector) return;
  const items = doc.querySelectorAll?.('.ft-home-v2-journey-stages li') ?? [];
  if (!items.length) return;

  items.forEach((li, i) => {
    const stage = COMPANION_RHYTHM_MILESTONES[i];
    if (!stage || !(li instanceof HTMLElement)) return;
    li.classList.add(INTERACTIVE_CLASS);
    if (li.dataset) li.dataset.journeyStage = stage;
    li.setAttribute('tabindex', '0');
    const label = li.textContent?.trim?.() ?? stage;
    li.setAttribute('aria-label', label);

    if (li.getAttribute(WIRED_ATTR) === '1') return;
    li.setAttribute(WIRED_ATTR, '1');

    li.addEventListener('mouseenter', () => {
      if (hoverSuppressedUntilPointerMove) return;
      if (pinnedLi && pinnedLi !== li) return;
      openTipForStageLi(li, translate, doc);
    });
    li.addEventListener('mouseleave', () => {
      if (pinnedLi === li) return;
      hideTip(doc);
    });
    li.addEventListener('focus', () => {
      if (pinnedLi && pinnedLi !== li) return;
      openTipForStageLi(li, translate, doc);
    });
    li.addEventListener('blur', () => {
      if (pinnedLi === li) return;
      hideTip(doc);
    });
    li.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (pinnedLi === li) {
        hideTip(doc, { force: true });
        return;
      }
      pinTipForLi(li, translate, doc);
    });
  });

  watchOpeningCloseForHoverTips(doc);

  if (!doc.documentElement?.dataset?.journeyStageTipDocWired) {
    if (doc.documentElement?.dataset) {
      doc.documentElement.dataset.journeyStageTipDocWired = '1';
    }
    doc.addEventListener(
      'click',
      (ev) => {
        const target = ev.target;
        if (!(target instanceof Node)) return;
        if (pinnedLi && pinnedLi.contains(target)) return;
        if (tipEl && tipEl.contains(target)) return;
        hideTip(doc, { force: true });
      },
      true
    );
  }
}

/**
 * @param {Document} doc
 */
function watchOpeningCloseForHoverTips(doc) {
  if (typeof MutationObserver !== 'function') return;
  const body = doc?.body;
  if (!body || typeof body !== 'object' || openingWatchWiredDocs.has(body)) return;
  openingWatchWiredDocs.add(body);
  let openingWasActive = Boolean(body.classList?.contains?.(OPENING_ACTIVE_BODY_CLASS));
  const observer = new MutationObserver(() => {
    const active = Boolean(body.classList?.contains?.(OPENING_ACTIVE_BODY_CLASS));
    if (openingWasActive && !active) {
      hoverSuppressedUntilPointerMove = true;
      hideTip(doc);
    }
    openingWasActive = active;
  });
  observer.observe(body, { attributes: true, attributeFilter: ['class'] });
  const release = () => {
    hoverSuppressedUntilPointerMove = false;
  };
  doc.addEventListener?.('pointermove', release, true);
  doc.addEventListener?.('mousemove', release, true);
}

/** @returns {string} */
export function homeLayoutV2JourneyStageTipStyles() {
  return `
    body.ft-home-layout-v2 #ft-home-v2-journey:not([hidden]) {
      pointer-events: none;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li.${INTERACTIVE_CLASS} {
      pointer-events: auto;
      cursor: help;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stage-tip {
      position: fixed;
      z-index: ${Z.CLUSTER + 2};
      max-width: min(320px, calc(100vw - 24px));
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 252, 245, 0.97);
      border: 1px solid rgba(139, 115, 85, 0.22);
      box-shadow: 0 8px 24px rgba(74, 58, 40, 0.12);
      color: rgba(74, 58, 40, 0.92);
      font-size: 0.72rem;
      font-weight: 500;
      line-height: 1.45;
      text-align: left;
      pointer-events: none;
    }
    body.ft-home-layout-v2 .ft-home-v2-journey-stages li.${PINNED_CLASS} {
      color: rgba(74, 58, 40, 0.95);
    }
  `;
}

/** @returns {void} */
export function resetHomeLayoutV2JourneyStageTipsForTests() {
  pinnedLi = null;
  tipEl = null;
  hoverSuppressedUntilPointerMove = false;
}