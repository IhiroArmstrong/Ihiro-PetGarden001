/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T156 · Home Layout V2 zen-space spatial polish & proportion refinement.
 *
 * Unifies all 7 visual goals in one cohesive stylesheet + lightweight line-icon pass:
 *   1. Frameless center stage: transparent stage & face so Yin, greeting, and Take a Moment
 *      rest directly in the zen room backdrop; tighter greeting-to-CTA spacing with soft
 *      borderless text-shadow legibility (no box), preserving 20s idle recede.
 *   2. Right-rail 5 cards compactified (~25%–30% shorter), warm frosted glass, subtle
 *      thin-stroke line icons, zero extra copy.
 *   3. Balanced 3-column desktop proportions (narrower right rail, uniform column gap)
 *      and unified 3-level typographic hierarchy.
 *   4. Restrained gold: only Take a Moment keeps the solid ochre-gold gradient; Quiet Circle
 *      Sit Together / Open circle / selected duration pills & left-rail secondary buttons
 *      use shared warm cream frosted glass tokens from buttonStyles.js.
 *   5. Left-rail cards unified (consistent radius, padding, lightweight glass, calmer shadow).
 *   6. Slim bottom growth path (thin warm line + restrained current-stage marker dot, D5 intact).
 *   7. Works alongside the lighter radial veil in zen-space-backdrop.css & borderless
 *      radial-gradient glow in home-zen-lighting.css.
 */

import {
  injectHomeWashiWoodVisualPolish,
  removeHomeWashiWoodVisualPolish
} from './homeWashiWoodVisualPolish.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const HOME_V2_ZEN_SPACE_POLISH_STYLE_ID = 'ft-home-v2-zen-space-polish-styles';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Minimalist thin-stroke line icon paths (18x18 viewBox) for the 5 right-rail cards.
 * Pure SVG primitives via createElementNS (pure DOM nodes only).
 */
export const RIGHT_ROW_ICON_SPECS = Object.freeze({
  'ft-home-v2-skeleton-right-sit-yin': Object.freeze([
    { tag: 'circle', attrs: { cx: '9', cy: '9', r: '6.2' } },
    { tag: 'circle', attrs: { cx: '9', cy: '9', r: '2.4' } }
  ]),
  'ft-home-v2-skeleton-right-thought-drop': Object.freeze([
    { tag: 'path', attrs: { d: 'M9 2.6C6.4 6.2 4.6 8.6 4.6 11.2a4.4 4.4 0 0 0 8.8 0C13.4 8.6 11.6 6.2 9 2.6Z' } }
  ]),
  'ft-home-v2-skeleton-right-guided': Object.freeze([
    { tag: 'path', attrs: { d: 'M3.5 9h1.8M7 6.2v5.6M10.5 4.6v8.8M14 7.2v3.6' } }
  ]),
  'ft-home-v2-skeleton-right-question': Object.freeze([
    { tag: 'path', attrs: { d: 'M5.2 3.2h7.6a1 1 0 0 1 1 1v10.6l-4.8-2.8-4.8 2.8V4.2a1 1 0 0 1 1-1Z' } }
  ]),
  'ft-home-v2-skeleton-right-grounding': Object.freeze([
    { tag: 'path', attrs: { d: 'M3.2 6.2h11.6M4.8 9.6h8.4M6.6 13h4.8' } }
  ])
});

/**
 * @returns {string}
 */
export function homeLayoutV2ZenSpacePolishCss() {
  return `
    /* ======================================================================
       T156 · Three-Column Proportions & Three-Level Typography (Desktop)
       ====================================================================== */
    body.ft-home-layout-v2.ft-home-v2-desktop {
      --ft-v2-left-side: clamp(236px, 19vw, 272px);
      --ft-v2-right-side: clamp(216px, 16.8vw, 242px);
      --ft-v2-col-gap: 20px;
      --ft-v2-bottom: calc(64px + env(safe-area-inset-bottom, 0px));
      --ft-v2-center-edge-left: calc(
        max(var(--ft-v2-pad, 16px), env(safe-area-inset-left, 0px)) +
          var(--ft-v2-left-side) +
          var(--ft-v2-col-gap)
      );
      --ft-v2-center-edge-right: calc(
        max(var(--ft-v2-pad, 16px), env(safe-area-inset-right, 0px)) +
          var(--ft-v2-right-side) +
          var(--ft-v2-col-gap)
      );
      --ft-v2-center-w: calc(
        100vw - var(--ft-v2-center-edge-left) - var(--ft-v2-center-edge-right)
      );
      --ft-v2-center-stage-h: calc(
        100vh - var(--ft-v2-top, 56px) - var(--ft-v2-bottom)
      );
      /* Unified 3-level typographic hierarchy */
      --ft-v2-type-l1: 1.56rem;
      --ft-v2-type-l2: 0.90rem;
      --ft-v2-type-l3: 0.75rem;
      --ft-v2-type-eyebrow: 0.68rem;
    }

    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left {
      width: var(--ft-v2-left-side);
      gap: 10px;
    }

    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection,
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-left-quiet-circle {
      margin: 0;
    }

    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-right {
      width: var(--ft-v2-right-side);
    }

    /* ======================================================================
       #5 (P0) · Frameless Center Stage — Yin, Greeting & CTA in Zen Room
       ====================================================================== */
    body.ft-home-v2-design-freeze #ft-home-v2-center-stage {
      background: transparent;
      border: none;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border-radius: 0;
      overflow: visible;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-center-stage {
      left: var(--ft-v2-center-edge-left);
      right: var(--ft-v2-center-edge-right);
    }

    body.ft-home-v2-design-freeze .ft-home-v2-center-stage__face {
      background: transparent;
      border: none;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border-radius: 0;
      overflow: visible;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #sprite-stage {
      left: calc(
        var(--ft-v2-center-edge-left) + var(--ft-v2-center-w) * 0.032
      ) !important;
      right: calc(
        var(--ft-v2-center-edge-right) + var(--ft-v2-center-w) * 0.032
      ) !important;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-wide-home-ctas {
      left: var(--ft-v2-center-edge-left) !important;
      right: var(--ft-v2-center-edge-right) !important;
    }

    /* Closer spacing between "Whenever you are ready." and "Take a Moment",
       with gentle borderless legibility halo (no box). */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-idle-greeting {
      top: calc(
        var(--ft-v2-top, 56px) + var(--ft-v2-center-stage-h) * 0.836
      ) !important;
      left: var(--ft-v2-center-edge-left) !important;
      right: var(--ft-v2-center-edge-right) !important;
      color: rgba(44, 31, 20, 0.90);
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      text-shadow:
        0 1px 10px rgba(255, 250, 240, 0.92),
        0 0 22px rgba(255, 249, 238, 0.72),
        0 1px 2px rgba(255, 252, 245, 0.88);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-begin-practice {
      top: calc(100% * 0.880) !important;
      width: clamp(216px, calc(var(--ft-v2-center-w) * 0.29), 268px) !important;
      height: clamp(52px, calc(var(--ft-v2-center-stage-h) * 0.074), 60px) !important;
      border-radius: 999px !important;
      background: ${PRIMARY_BTN_BG};
      color: ${PRIMARY_BTN_TEXT};
      box-shadow:
        0 6px 18px rgba(142, 110, 33, 0.26),
        0 2px 6px rgba(44, 31, 20, 0.10);
      transition: background 180ms ease, transform 140ms ease, box-shadow 180ms ease;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-begin-practice:hover:not(:disabled) {
      background: ${PRIMARY_BTN_BG_HOVER};
      box-shadow:
        0 8px 22px rgba(142, 110, 33, 0.30),
        0 2px 8px rgba(44, 31, 20, 0.12);
    }

    /* ======================================================================
       #3 · Right-Rail 5 Cards Compactified (~25%–30% shorter) + Line Icons
       ====================================================================== */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list {
      justify-content: flex-start;
      gap: 10px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row {
      flex: 0 0 auto;
      align-items: center;
      gap: 11px;
      min-height: 92px;
      padding: 13px 14px;
      border-radius: 18px;
      border: 1px solid rgba(139, 115, 85, 0.14);
      background: rgba(255, 252, 245, 0.64);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(44, 31, 20, 0.035);
      transition: background 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row:hover {
      background: rgba(255, 252, 245, 0.80);
      border-color: rgba(165, 130, 46, 0.28);
      box-shadow: 0 6px 18px rgba(44, 31, 20, 0.055);
    }

    body.ft-home-v2-design-freeze .ft-home-v2-right-row__icon {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 10px;
      background: rgba(139, 115, 85, 0.06);
      color: rgba(114, 92, 64, 0.72);
      pointer-events: none;
    }

    body.ft-home-v2-design-freeze .ft-home-v2-right-row__icon svg {
      width: 17px;
      height: 17px;
      display: block;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row__title {
      font-size: var(--ft-v2-type-l2, 0.90rem);
      font-weight: 600;
      line-height: 1.3;
      color: rgba(54, 42, 30, 0.92);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row__sub {
      margin-top: 3px;
      font-size: var(--ft-v2-type-l3, 0.75rem);
      font-weight: 400;
      line-height: 1.38;
      color: rgba(74, 58, 40, 0.68);
    }

    /* ======================================================================
       #4 · Left-Rail Cards Unified & Lightweight
       ====================================================================== */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-design-card {
      padding: 11px 14px;
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.64);
      border: 1px solid rgba(139, 115, 85, 0.14);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(44, 31, 20, 0.035);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-calm,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-today {
      padding: 10px 14px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-design-card__title {
      margin: 0 0 6px;
      font-size: var(--ft-v2-type-eyebrow, 0.68rem);
      font-weight: 700;
      letter-spacing: 0.09em;
      color: rgba(84, 66, 46, 0.58);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-calm-copy strong {
      font-size: var(--ft-v2-type-l2, 0.90rem);
      font-weight: 600;
      color: rgba(54, 42, 30, 0.92);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-calm-copy span {
      font-size: var(--ft-v2-type-l3, 0.75rem);
      color: rgba(74, 58, 40, 0.68);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-today .ft-home-v2-today-min {
      font-size: var(--ft-v2-type-l1, 1.56rem);
      font-weight: 700;
      line-height: 1.18;
      color: rgba(44, 31, 20, 0.92);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-today .ft-home-v2-today-days {
      margin-top: 3px;
      font-size: var(--ft-v2-type-l3, 0.75rem);
      color: rgba(74, 58, 40, 0.68);
    }

    /* Rationalize internal rhythm inside WHERE YOU ARE */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-where {
      padding: 11px 14px 10px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body {
      padding-top: 4px;
      gap: 6px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection .quiet-reflection-card {
      padding: 11px 14px;
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.64);
      border: 1px solid rgba(139, 115, 85, 0.14);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(44, 31, 20, 0.035);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection .quiet-reflection-card__title {
      font-size: var(--ft-v2-type-l2, 0.90rem);
      font-weight: 600;
      color: rgba(54, 42, 30, 0.92);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection .quiet-reflection-card__subtitle {
      margin-top: 3px;
      font-size: var(--ft-v2-type-l3, 0.75rem);
      line-height: 1.38;
      color: rgba(74, 58, 40, 0.68);
      opacity: 1;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle > .qc-shared-home {
      padding: 11px 14px;
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.64);
      border: 1px solid rgba(139, 115, 85, 0.14);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(44, 31, 20, 0.035);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle .qc-title {
      font-size: var(--ft-v2-type-l2, 0.90rem);
      font-weight: 600;
      color: rgba(54, 42, 30, 0.92);
    }

    /* ======================================================================
       #7 · Restrained Gold — Only Take a Moment Uses Solid Ochre Gold
       Demote Quiet Circle Sit Together / Open circle / selected pills &
       left-rail secondary controls to shared warm cream frosted glass.
       ====================================================================== */
    body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-primary {
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      border: 1px solid rgba(165, 130, 46, 0.36);
      box-shadow: 0 2px 8px rgba(44, 31, 20, 0.04);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      font-weight: 600;
    }

    body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-primary:hover:not(:disabled) {
      background: ${SECONDARY_BTN_BG_HOVER};
      border-color: rgba(165, 130, 46, 0.54);
    }

    body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-secondary {
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      border: 1px solid ${SECONDARY_BTN_BORDER};
    }

    body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-secondary:hover:not(:disabled) {
      background: ${SECONDARY_BTN_BG_HOVER};
    }

    body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-duration[aria-pressed="true"] {
      background: ${SECONDARY_BTN_BG_HOVER};
      border-color: rgba(165, 130, 46, 0.56);
      color: ${SECONDARY_BTN_TEXT};
      font-weight: 650;
      box-shadow: inset 0 0 0 1px rgba(165, 130, 46, 0.16);
    }

    body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .ft-home-v2-where-more-btn {
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      border: 1px solid ${SECONDARY_BTN_BORDER};
    }

    body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .ft-home-v2-where-more-btn:hover {
      background: ${SECONDARY_BTN_BG_HOVER};
    }

    /* ======================================================================
       #8 · Refined Bottom Growth Path (Slimmer, Fine Warm Line + Marker)
       ====================================================================== */
    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-journey:not([hidden]) {
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      padding: 6px 20px 8px;
      border-radius: 14px;
      background: rgba(255, 252, 245, 0.46);
      border: 1px solid rgba(139, 115, 85, 0.10);
      box-shadow: 0 2px 10px rgba(44, 31, 20, 0.025);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-stages li {
      font-size: 0.70rem;
      font-weight: 500;
      letter-spacing: 0.015em;
      color: rgba(74, 58, 40, 0.52);
      transition: color 180ms ease;
    }

    body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-stages li.is-here {
      color: rgba(54, 42, 30, 0.92);
      font-weight: 650;
    }

    body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-stages li.is-here::before {
      content: '';
      display: inline-block;
      width: 5px;
      height: 5px;
      margin-right: 6px;
      border-radius: 50%;
      vertical-align: middle;
      background: rgb(156, 122, 46);
      box-shadow: 0 0 0 2px rgba(165, 130, 46, 0.18);
    }

    body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-track {
      height: 2px;
      margin: 5px 0 0;
      background: rgba(139, 115, 85, 0.16);
    }

    body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-track__fill {
      background: linear-gradient(
        90deg,
        rgba(165, 130, 46, 0.70) 0%,
        rgba(142, 110, 33, 0.92) 100%
      );
    }

    @media (prefers-reduced-motion: reduce) {
      body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-begin-practice,
      body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row,
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-stages li {
        transition: none;
      }
    }
  `;
}

/**
 * Attach delicate thin-stroke SVG line icons to the 5 right-rail cards idempotently.
 * @param {Document | null | undefined} [doc]
 * @returns {void}
 */
export function syncHomeLayoutV2RightRowIcons(doc = globalThis.document) {
  if (!doc || typeof doc.getElementById !== 'function' || typeof doc.createElement !== 'function') {
    return;
  }
  const createSvg =
    typeof doc.createElementNS === 'function'
      ? (tag) => doc.createElementNS(SVG_NS, tag)
      : (tag) => doc.createElement(tag);

  for (const [rowId, shapes] of Object.entries(RIGHT_ROW_ICON_SPECS)) {
    const row = doc.getElementById(rowId);
    if (!row) continue;
    if (typeof row.querySelector === 'function' && row.querySelector('.ft-home-v2-right-row__icon')) {
      continue;
    }
    const wrap = doc.createElement('span');
    wrap.className = 'ft-home-v2-right-row__icon';
    wrap.setAttribute('aria-hidden', 'true');

    const svg = createSvg('svg');
    svg.setAttribute('viewBox', '0 0 18 18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.45');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    for (const shape of shapes) {
      const node = createSvg(shape.tag);
      for (const [k, v] of Object.entries(shape.attrs)) {
        node.setAttribute(k, v);
      }
      svg.appendChild(node);
    }
    wrap.appendChild(svg);

    const text = typeof row.querySelector === 'function'
      ? row.querySelector('.ft-home-v2-right-row__text')
      : null;
    if (text && typeof row.insertBefore === 'function') {
      row.insertBefore(wrap, text);
    } else if (typeof row.insertBefore === 'function' && row.firstChild) {
      row.insertBefore(wrap, row.firstChild);
    } else if (typeof row.appendChild === 'function') {
      row.appendChild(wrap);
    }
  }
}

/**
 * Inject or refresh the T156 zen-space polish stylesheet and right-rail line icons.
 * @param {Document | null | undefined} [doc]
 * @returns {void}
 */
export function injectHomeLayoutV2ZenSpacePolish(doc = globalThis.document) {
  if (!doc || !doc.head || typeof doc.createElement !== 'function') return;
  let style = typeof doc.getElementById === 'function'
    ? doc.getElementById(HOME_V2_ZEN_SPACE_POLISH_STYLE_ID)
    : null;
  if (!style) {
    style = doc.createElement('style');
    style.id = HOME_V2_ZEN_SPACE_POLISH_STYLE_ID;
    doc.head.appendChild(style);
  }
  style.textContent = homeLayoutV2ZenSpacePolishCss();
  syncHomeLayoutV2RightRowIcons(doc);
  injectHomeWashiWoodVisualPolish(doc);
}

/**
 * Remove the T156 zen-space polish stylesheet when Home v2 is disabled.
 * @param {Document | null | undefined} [doc]
 * @returns {void}
 */
export function removeHomeLayoutV2ZenSpacePolish(doc = globalThis.document) {
  if (!doc || typeof doc.getElementById !== 'function') return;
  doc.getElementById(HOME_V2_ZEN_SPACE_POLISH_STYLE_ID)?.remove?.();
  removeHomeWashiWoodVisualPolish(doc);
}
