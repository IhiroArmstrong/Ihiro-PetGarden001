/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T160 · Hand-drawn warm natural SVG icons for the home right rail.
 * Built with createElementNS only (no HTML injection). Decorative: aria-hidden.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** @type {Readonly<Record<string, ReadonlyArray<{ tag: string, attrs: Record<string, string> }>>>} */
export const HOME_ZEN_WASHI_ICON_SPECS = Object.freeze({
  'ft-home-v2-skeleton-right-sit-yin': Object.freeze([
    { tag: 'circle', attrs: { cx: '12', cy: '6.2', r: '2.5', fill: 'currentColor', stroke: 'none' } },
    { tag: 'path', attrs: { d: 'M8.2 10.2c.4-1.5 1.8-2.4 3.8-2.4s3.4.9 3.8 2.4c.3 1.2-.2 2.2-1.1 2.8h-5.4c-.9-.6-1.4-1.6-1.1-2.8Z', fill: 'currentColor', stroke: 'none' } },
    { tag: 'path', attrs: { d: 'M6.4 16.6c.6-2.2 2.6-3.4 5.6-3.4s5 1.2 5.6 3.4', fill: 'none' } },
    { tag: 'path', attrs: { d: 'M5.2 18.2h13.6', fill: 'none' } }
  ]),
  'ft-home-v2-skeleton-right-thought-drop': Object.freeze([
    { tag: 'path', attrs: { d: 'M12 3.4C9.2 7.4 7.2 10 7.2 12.8a4.8 4.8 0 0 0 9.6 0C16.8 10 14.8 7.4 12 3.4Z', fill: 'currentColor', stroke: 'none', opacity: '0.88' } },
    { tag: 'path', attrs: { d: 'M10.2 12.6c.2 1.5 1.1 2.4 2.4 2.6', fill: 'none', stroke: '#fff8ee' } }
  ]),
  'ft-home-v2-skeleton-right-guided': Object.freeze([
    { tag: 'path', attrs: { d: 'M5.2 11.2c0 3.4 3 5.6 6.8 5.6s6.8-2.2 6.8-5.6', fill: 'currentColor', stroke: 'none', opacity: '0.9' } },
    { tag: 'ellipse', attrs: { cx: '12', cy: '11.1', rx: '6.8', ry: '1.7', fill: 'none' } },
    { tag: 'path', attrs: { d: 'M16.6 5.2 19.2 8.4', fill: 'none' } },
    { tag: 'circle', attrs: { cx: '16.2', cy: '4.8', r: '1.1', fill: 'currentColor', stroke: 'none' } }
  ]),
  'ft-home-v2-skeleton-right-question': Object.freeze([
    { tag: 'path', attrs: { d: 'M7.2 6.2h8.2c1.2 0 2 .8 2 1.8v8.4c0 1-.8 1.8-2 1.8H7.2c-1.2 0-2-.8-2-1.8V8c0-1 .8-1.8 2-1.8Z', fill: 'currentColor', stroke: 'none', opacity: '0.82' } },
    { tag: 'path', attrs: { d: 'M8.4 9.4h6.2M8.4 12h6.2M8.4 14.6h4.2', fill: 'none', stroke: '#fff8ee' } },
    { tag: 'path', attrs: { d: 'M6.2 5.2c0-1 .8-1.6 1.8-1.6h7.2', fill: 'none' } }
  ]),
  'ft-home-v2-skeleton-right-grounding': Object.freeze([
    { tag: 'ellipse', attrs: { cx: '12', cy: '17.2', rx: '6.4', ry: '2.1', fill: 'currentColor', stroke: 'none', opacity: '0.9' } },
    { tag: 'ellipse', attrs: { cx: '12', cy: '13.2', rx: '4.8', ry: '1.8', fill: 'currentColor', stroke: 'none', opacity: '0.78' } },
    { tag: 'ellipse', attrs: { cx: '12', cy: '9.6', rx: '3.3', ry: '1.5', fill: 'currentColor', stroke: 'none', opacity: '0.7' } },
    { tag: 'ellipse', attrs: { cx: '12', cy: '6.6', rx: '2.1', ry: '1.2', fill: 'currentColor', stroke: 'none', opacity: '0.62' } }
  ])
});

export const HOME_ZEN_WASHI_FALLBACK_ICON = Object.freeze([
  { tag: 'circle', attrs: { cx: '12', cy: '12', r: '5.2', fill: 'none' } },
  { tag: 'circle', attrs: { cx: '12', cy: '12', r: '1.6', fill: 'currentColor', stroke: 'none' } }
]);

function createSvgNode(doc, tag) {
  return typeof doc.createElementNS === 'function'
    ? doc.createElementNS(SVG_NS, tag)
    : doc.createElement(tag);
}

/**
 * @param {Document} doc
 * @param {ReadonlyArray<{ tag: string, attrs: Record<string, string> }>} shapes
 */
export function buildHomeZenWashiSvg(doc, shapes) {
  const svg = createSvgNode(doc, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.35');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const shape of shapes) {
    const node = createSvgNode(doc, shape.tag);
    for (const [k, v] of Object.entries(shape.attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  }
  return svg;
}

/**
 * Replace right-rail line icons with warm natural icons inside circular badges.
 * @param {Document | null | undefined} [doc]
 */
export function syncHomeZenWashiIcons(doc = globalThis.document) {
  if (!doc || typeof doc.getElementById !== 'function' || typeof doc.createElement !== 'function') return;
  const rows = typeof doc.querySelectorAll === 'function'
    ? Array.from(doc.querySelectorAll('.ft-home-v2-right-row'))
    : [];
  const ids = new Set(Object.keys(HOME_ZEN_WASHI_ICON_SPECS));
  for (const row of rows) {
    if (row?.id) ids.add(row.id);
  }
  for (const rowId of ids) {
    const row = doc.getElementById(rowId);
    if (!row) continue;
    const shapes = HOME_ZEN_WASHI_ICON_SPECS[rowId] || HOME_ZEN_WASHI_FALLBACK_ICON;
    let wrap = typeof row.querySelector === 'function'
      ? row.querySelector('.ft-home-v2-right-row__icon')
      : null;
    if (!wrap) {
      wrap = doc.createElement('span');
      wrap.className = 'ft-home-v2-right-row__icon';
      wrap.setAttribute('aria-hidden', 'true');
      const text = typeof row.querySelector === 'function'
        ? row.querySelector('.ft-home-v2-right-row__text')
        : null;
      if (text && typeof row.insertBefore === 'function') row.insertBefore(wrap, text);
      else if (typeof row.appendChild === 'function') row.appendChild(wrap);
    }
    if (typeof wrap.getAttribute === 'function' && wrap.getAttribute('data-washi-icon') === '1') continue;
    wrap.setAttribute('aria-hidden', 'true');
    wrap.setAttribute('data-washi-icon', '1');
    if (typeof wrap.removeChild === 'function') {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    } else if (Array.isArray(wrap.children)) {
      wrap.children.length = 0;
    }
    wrap.appendChild(buildHomeZenWashiSvg(doc, shapes));
  }
}

const BELL_SHAPES = Object.freeze([
  { tag: 'path', attrs: { d: 'M6.4 16.2h11.2c-.8-1.1-1.3-2.2-1.3-4.1 0-2.6-1.6-4.6-4.3-4.6s-4.3 2-4.3 4.6c0 1.9-.5 3-1.3 4.1Z', fill: 'currentColor', stroke: 'none', opacity: '0.9' } },
  { tag: 'path', attrs: { d: 'M10.2 17.4a1.8 1.8 0 0 0 3.6 0', fill: 'none' } },
  { tag: 'path', attrs: { d: 'M12 5.4V4.2', fill: 'none' } }
]);

/**
 * Swap the colorful bell emoji fallback for a warm natural SVG, keeping the label.
 * @param {Document | null | undefined} [doc]
 */
export function syncHomeZenWashiTopBarIcons(doc = globalThis.document) {
  if (!doc || typeof doc.getElementById !== 'function') return;
  const bell = doc.getElementById('ft-home-v2-topbar-notifications');
  if (!bell || typeof bell.getAttribute !== 'function' || bell.getAttribute('data-washi-icon') === '1') return;
  const label = bell.getAttribute('aria-label');
  bell.setAttribute('data-washi-icon', '1');
  if (typeof bell.removeChild === 'function') {
    while (bell.firstChild) bell.removeChild(bell.firstChild);
  } else {
    bell.textContent = '';
  }
  if (typeof bell.appendChild === 'function') bell.appendChild(buildHomeZenWashiSvg(doc, BELL_SHAPES));
  if (label) bell.setAttribute('aria-label', label);
}
