/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T120-刀 2 · Home zen room day/night light atmosphere layer.
 *
 * Wide desktop (>=900px) + `body.ft-home-layout-v2` only (gated in CSS).
 * Pure visual: one aria-hidden, pointer-events:none layer as the first child of
 * `.ft-home-v2-center-stage__face` (the deeper zen paper backdrop inside
 * `#ft-home-v2-center-stage`, which sits in `#app` before `#sprite-overlay`),
 * so the wash paints over the face backdrop and under Yin.
 *
 * Periods reuse the existing 4-slot local clock `practiceTimeSlotForLocalDate`
 * (morning 05–11 · afternoon 12–16 · evening 17–21 · lateNight 22–04), mapped to
 * morning / day / evening / night.
 *
 * Mounted from `homeLayoutV2ResponsiveZIndexFix.js#injectHomeLayoutV2ResponsiveZIndexFix`,
 * which `applyHomeLayoutV2Chrome` calls on the non-DEV product path whenever v2 is
 * enabled (and removes when disabled). No main.js change.
 */

import {
  PRACTICE_TIME_SLOT,
  practiceTimeSlotForLocalDate
} from '../core/coPracticeResearchIsoWeek.js';

export const ZEN_LIGHTING_PERIODS = Object.freeze({
  MORNING: 'morning',
  DAY: 'day',
  EVENING: 'evening',
  NIGHT: 'night'
});

export const ZEN_LIGHTING_TEST_ID = 'ft-home-v2-zen-lighting';
export const ZEN_LIGHTING_CLASS = 'ft-home-v2-zen-lighting';
export const ZEN_LIGHTING_PERIOD_ATTR = 'data-zen-lighting-period';
export const ZEN_LIGHTING_STYLE_ID = 'ft-home-v2-zen-lighting-styles';
export const ZEN_LIGHTING_STAGE_ID = 'ft-home-v2-center-stage';
export const ZEN_LIGHTING_FACE_CLASS = 'ft-home-v2-center-stage__face';
export const ZEN_LIGHTING_SYNC_INTERVAL_MS = 60_000;

const SLOT_TO_PERIOD = Object.freeze({
  [PRACTICE_TIME_SLOT.MORNING]: ZEN_LIGHTING_PERIODS.MORNING,
  [PRACTICE_TIME_SLOT.AFTERNOON]: ZEN_LIGHTING_PERIODS.DAY,
  [PRACTICE_TIME_SLOT.EVENING]: ZEN_LIGHTING_PERIODS.EVENING,
  [PRACTICE_TIME_SLOT.LATE_NIGHT]: ZEN_LIGHTING_PERIODS.NIGHT
});

/**
 * @param {Date} [date]
 * @returns {'morning'|'day'|'evening'|'night'}
 */
export function resolveZenLightingPeriod(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const slot = practiceTimeSlotForLocalDate(d);
  return SLOT_TO_PERIOD[slot] ?? ZEN_LIGHTING_PERIODS.DAY;
}

/** @type {MutationObserver | null} */
let stageObserver = null;
/** @type {ReturnType<typeof setInterval> | null} */
let syncTimer = null;
let mounted = false;

let cssText = '';
let cssLoading = null;

/**
 * Load the CSS lazily. Other existing unit tests import the host module under
 * plain `node --test`, which cannot load Vite `?inline` CSS; a static import
 * would break them. Vite resolves this dynamic import into the bundle.
 * @param {Document} doc
 */
function loadCss(doc) {
  if (cssText || cssLoading) return cssLoading;
  cssLoading = import('../styles/home-zen-lighting.css?inline')
    .then((m) => {
      cssText = typeof m?.default === 'string' ? m.default : '';
      if (mounted) injectStyles(doc);
    })
    .catch(() => {});
  return cssLoading;
}

function injectStyles(doc) {
  if (!doc?.head || typeof doc.createElement !== 'function') return;
  if (!cssText) {
    loadCss(doc);
    return;
  }
  let style = doc.getElementById(ZEN_LIGHTING_STYLE_ID);
  if (!style) {
    style = doc.createElement('style');
    style.id = ZEN_LIGHTING_STYLE_ID;
    doc.head.appendChild(style);
  }
  if (style.textContent !== cssText) style.textContent = cssText;
}

function createLayer(doc) {
  const el = doc.createElement('div');
  el.className = ZEN_LIGHTING_CLASS;
  el.setAttribute('data-testid', ZEN_LIGHTING_TEST_ID);
  el.setAttribute('aria-hidden', 'true');
  return el;
}

/**
 * Ensure the layer exists as the first child of the center stage and reflects
 * the current period. Idempotent.
 * @param {Document} [doc]
 * @param {Date} [now]
 * @returns {HTMLElement | null}
 */
export function syncHomeLayoutV2ZenLighting(doc = globalThis.document, now = new Date()) {
  if (!doc?.getElementById) return null;
  const stage = doc.getElementById(ZEN_LIGHTING_STAGE_ID);
  if (!stage || typeof stage.appendChild !== 'function') return null;
  const host =
    stage.querySelector?.(`:scope > .${ZEN_LIGHTING_FACE_CLASS}`) ??
    Array.from(stage.children ?? []).find((c) =>
      c.classList?.contains?.(ZEN_LIGHTING_FACE_CLASS)
    ) ??
    stage;
  let layer =
    Array.from(host.children ?? []).find((c) =>
      c.classList?.contains?.(ZEN_LIGHTING_CLASS)
    ) ?? null;
  if (!layer) {
    layer = createLayer(doc);
    if (host.firstChild && typeof host.insertBefore === 'function') {
      host.insertBefore(layer, host.firstChild);
    } else {
      host.appendChild(layer);
    }
  } else if (host.firstChild !== layer && typeof host.insertBefore === 'function') {
    host.insertBefore(layer, host.firstChild);
  }
  // Drop stray duplicates (e.g. stage rebuilt elsewhere).
  for (const dup of Array.from(doc.querySelectorAll?.(`.${ZEN_LIGHTING_CLASS}`) ?? [])) {
    if (dup !== layer) dup.remove?.();
  }
  if (typeof layer.getAttribute !== 'function' || typeof layer.setAttribute !== 'function') {
    return layer;
  }
  if (layer.getAttribute('aria-hidden') !== 'true') layer.setAttribute('aria-hidden', 'true');
  const period = resolveZenLightingPeriod(now);
  if (layer.getAttribute(ZEN_LIGHTING_PERIOD_ATTR) !== period) {
    layer.setAttribute(ZEN_LIGHTING_PERIOD_ATTR, period);
  }
  return layer;
}

/**
 * Mount (idempotent). Observes DOM so a rebuilt stage gets the layer back, and
 * re-syncs the period every 60s.
 * @param {{ document?: Document, now?: () => Date, setIntervalFn?: Function }} [opts]
 */
export function mountHomeLayoutV2ZenLighting(opts = {}) {
  const doc = opts.document ?? globalThis.document;
  if (!doc?.getElementById) return null;
  const now = typeof opts.now === 'function' ? opts.now : () => new Date();
  injectStyles(doc);
  const layer = syncHomeLayoutV2ZenLighting(doc, now());
  if (mounted) return layer;
  mounted = true;

  if (typeof MutationObserver === 'function' && doc.body) {
    stageObserver = new MutationObserver(() => {
      if (!mounted) return;
      const stage = doc.getElementById(ZEN_LIGHTING_STAGE_ID);
      if (!stage) return;
      const face =
        Array.from(stage.children ?? []).find((c) =>
          c.classList?.contains?.(ZEN_LIGHTING_FACE_CLASS)
        ) ?? stage;
      const first = face.firstChild;
      if (!first || !first.classList?.contains?.(ZEN_LIGHTING_CLASS)) {
        syncHomeLayoutV2ZenLighting(doc, now());
      }
    });
    stageObserver.observe(doc.body, { childList: true, subtree: true });
  }

  const setIntervalFn = opts.setIntervalFn ?? globalThis.setInterval;
  if (typeof setIntervalFn === 'function') {
    syncTimer = setIntervalFn(() => {
      if (mounted) syncHomeLayoutV2ZenLighting(doc, now());
    }, ZEN_LIGHTING_SYNC_INTERVAL_MS);
    syncTimer?.unref?.();
  }
  return layer;
}

/**
 * Remove layer, styles, observer and timer.
 * @param {Document} [doc]
 */
export function unmountHomeLayoutV2ZenLighting(doc = globalThis.document) {
  mounted = false;
  stageObserver?.disconnect?.();
  stageObserver = null;
  if (syncTimer != null) {
    (globalThis.clearInterval ?? clearInterval)(syncTimer);
    syncTimer = null;
  }
  if (!doc?.querySelectorAll) return;
  for (const el of Array.from(doc.querySelectorAll(`.${ZEN_LIGHTING_CLASS}`))) el.remove?.();
  doc.getElementById?.(ZEN_LIGHTING_STYLE_ID)?.remove?.();
}

/** @returns {boolean} */
export function isHomeLayoutV2ZenLightingMounted() {
  return mounted;
}
