/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P1 fix — Practice Paper "How sitting felt lately" 7-day self-rating dots.
 *
 * The renderer (GrowthJourneyDetailUI) writes the full rating word
 * (Ease / Restless / Tired) under every dot. Each slot is only ~2.2em wide in
 * the 240–280px left column, so neighbouring words collide into
 * "EaseRestlessTired…". This module decorates the rendered block after the
 * fact (the renderer file is owned by another in-flight change):
 *   - removes the per-dot word labels,
 *   - gives every dot a full aria-label + title ("2026-12-26 · Ease"),
 *   - appends one wrapping 3-item legend (warm beige Ease · misty blue
 *     Restless · pale ochre Tired) below the dot row, reusing the existing
 *     AWAKEN_CHECKIN_LABEL_* keys.
 * Read-only presentation; no ledger, no storage, no new copy keys.
 */

import { getLocale, onLocaleChange, t } from '../locales/i18n.js';
import { awakenCheckInLabelLocaleKey } from './practicePaperCheckInRhythm.js';

export const PRACTICE_PAPER_CHECK_IN_LEGEND_STYLE_ID =
  'practice-paper-check-in-legend-style';
export const PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID = 'practice-paper-check-in-legend';

const SECTION_SELECTOR = '[data-testid="practice-paper-check-in-rhythm"]';
const SLOTS_SELECTOR = '.growth-journey-detail__paper-check-in-slots';
const SLOT_SELECTOR = '.growth-journey-detail__paper-check-in-slot';
const DOT_SELECTOR = '.growth-journey-detail__paper-check-in-dot';
const LABEL_SELECTOR = '.growth-journey-detail__paper-check-in-label';

/** Legend order and tone for each end self-rating. */
export const PRACTICE_PAPER_CHECK_IN_LEGEND_ITEMS = Object.freeze([
  Object.freeze({ label: 'ease', tone: 'warm-beige' }),
  Object.freeze({ label: 'restless', tone: 'misty-blue' }),
  Object.freeze({ label: 'tired', tone: 'pale-ochre' })
]);

const TONE_TO_LABEL = Object.freeze({
  'warm-beige': 'ease',
  'misty-blue': 'restless',
  'pale-ochre': 'tired'
});

export const PRACTICE_PAPER_CHECK_IN_LEGEND_CSS = `
      [data-testid="practice-paper-check-in-rhythm"] .growth-journey-detail__paper-check-in-slots {
        flex-wrap: nowrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        max-width: 100%;
        padding: 2px 4px;
        box-sizing: border-box;
      }
      [data-testid="practice-paper-check-in-rhythm"] .growth-journey-detail__paper-check-in-slot {
        flex: 0 0 auto;
        min-width: 0;
        min-height: 0;
        margin: 0;
        flex-direction: row;
        gap: 0;
      }
      [data-testid="practice-paper-check-in-rhythm"] .growth-journey-detail__paper-check-in-label {
        display: none;
      }
      [data-testid="practice-paper-check-in-rhythm"] .growth-journey-detail__paper-check-in-dot {
        width: 10px;
        height: 10px;
      }
      .practice-paper-check-in-legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        max-width: 100%;
        box-sizing: border-box;
        font-size: 0.76rem;
        line-height: 1.4;
        color: rgba(44, 31, 20, 0.78);
      }
      .practice-paper-check-in-legend__item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        min-width: 0;
      }
      .practice-paper-check-in-legend__swatch {
        display: inline-block;
        flex: 0 0 auto;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        box-sizing: border-box;
        border: 1px solid rgba(44, 31, 20, 0.2);
      }
      .practice-paper-check-in-legend__swatch[data-tone='warm-beige'] {
        background: #e8d3b0;
        border-color: rgba(140, 112, 72, 0.35);
      }
      .practice-paper-check-in-legend__swatch[data-tone='misty-blue'] {
        background: #b9c6d3;
        border-color: rgba(90, 110, 128, 0.35);
      }
      .practice-paper-check-in-legend__swatch[data-tone='pale-ochre'] {
        background: #d9b98a;
        border-color: rgba(140, 108, 64, 0.38);
      }
      .practice-paper-check-in-legend__text {
        overflow-wrap: anywhere;
      }
`;

function ratingText(label) {
  return t(awakenCheckInLabelLocaleKey(label));
}

function ensureStyle(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (typeof doc.getElementById === 'function' && doc.getElementById(PRACTICE_PAPER_CHECK_IN_LEGEND_STYLE_ID)) {
    return;
  }
  const style = doc.createElement('style');
  style.id = PRACTICE_PAPER_CHECK_IN_LEGEND_STYLE_ID;
  style.textContent = PRACTICE_PAPER_CHECK_IN_LEGEND_CSS;
  const host = doc.head || doc.body || doc.documentElement;
  if (host && typeof host.appendChild === 'function') host.appendChild(style);
}

function setAttrIfChanged(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function decorateDot(cell) {
  const dot = cell.querySelector(DOT_SELECTOR);
  if (!dot) return;
  const dateKey = typeof cell.dataset?.dateKey === 'string' ? cell.dataset.dateKey : '';
  const label = TONE_TO_LABEL[dot.dataset?.tone] || null;
  const rating = label ? ratingText(label) : '';
  const text = [dateKey, rating].filter(Boolean).join(' · ');
  if (dot.getAttribute('aria-hidden') !== null) dot.removeAttribute('aria-hidden');
  setAttrIfChanged(dot, 'role', 'img');
  if (text) {
    setAttrIfChanged(dot, 'aria-label', text);
    setAttrIfChanged(dot, 'title', text);
  }
}

function buildLegend(doc) {
  const legend = doc.createElement('ul');
  legend.className = 'practice-paper-check-in-legend';
  legend.dataset.testid = PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID;
  for (const item of PRACTICE_PAPER_CHECK_IN_LEGEND_ITEMS) {
    const li = doc.createElement('li');
    li.className = 'practice-paper-check-in-legend__item';
    li.dataset.rating = item.label;
    const swatch = doc.createElement('span');
    swatch.className = 'practice-paper-check-in-legend__swatch';
    swatch.dataset.tone = item.tone;
    swatch.setAttribute('aria-hidden', 'true');
    const text = doc.createElement('span');
    text.className = 'practice-paper-check-in-legend__text';
    text.textContent = ratingText(item.label);
    li.appendChild(swatch);
    li.appendChild(text);
    legend.appendChild(li);
  }
  legend.dataset.locale = getLocale();
  return legend;
}

function refreshLegendText(legend) {
  const locale = getLocale();
  if (legend.dataset.locale === locale) return;
  for (const li of Array.from(legend.children || [])) {
    const rating = li.dataset?.rating;
    if (rating !== 'ease' && rating !== 'restless' && rating !== 'tired') continue;
    const text = li.querySelector('.practice-paper-check-in-legend__text');
    if (text) text.textContent = ratingText(rating);
  }
  legend.dataset.locale = locale;
}

/**
 * Decorate one rendered "How sitting felt lately" section. Idempotent.
 * @param {Element | null | undefined} section
 * @returns {boolean} true when the section was decorated
 */
export function decoratePracticePaperCheckInRhythm(section) {
  if (!section || typeof section.querySelector !== 'function') return false;
  const doc = section.ownerDocument;
  if (!doc) return false;
  const slots = section.querySelector(SLOTS_SELECTOR);
  if (!slots) return false;
  ensureStyle(doc);

  for (const cell of Array.from(slots.querySelectorAll(SLOT_SELECTOR))) {
    for (const label of Array.from(cell.querySelectorAll(LABEL_SELECTOR))) {
      label.remove();
    }
    decorateDot(cell);
  }

  let legend = section.querySelector(`[data-testid="${PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID}"]`);
  if (!legend) {
    legend = buildLegend(doc);
    if (typeof slots.after === 'function') slots.after(legend);
    else section.appendChild(legend);
  } else {
    refreshLegendText(legend);
  }
  return true;
}

/**
 * Decorate every rendered rhythm section under root.
 * @param {ParentNode | null | undefined} root
 * @returns {number}
 */
export function decorateAllPracticePaperCheckInRhythms(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return 0;
  let count = 0;
  for (const section of Array.from(root.querySelectorAll(SECTION_SELECTOR))) {
    if (decoratePracticePaperCheckInRhythm(section)) count += 1;
  }
  return count;
}

let installed = false;

/**
 * Install once in the browser: decorate existing blocks, watch for re-renders,
 * and refresh legend / dot text when the locale changes. No-op without a DOM.
 * @param {Document} [doc]
 * @returns {boolean}
 */
export function installPracticePaperCheckInRhythmLegend(doc = globalThis.document) {
  if (installed) return false;
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  installed = true;
  const run = () => decorateAllPracticePaperCheckInRhythms(doc);
  run();
  const target = doc.documentElement || doc.body;
  const Observer = globalThis.MutationObserver;
  if (typeof Observer === 'function' && target) {
    const observer = new Observer(() => run());
    observer.observe(target, { childList: true, subtree: true });
  }
  onLocaleChange(() => run());
  return true;
}
