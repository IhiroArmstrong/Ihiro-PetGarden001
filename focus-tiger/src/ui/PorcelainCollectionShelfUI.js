/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Porcelain keepsake shelf — standalone, read-only display of the 59 approved
 * porcelain keepsakes (focus-tiger/src/core/porcelainCollectionCatalog.js),
 * grouped by the 10 glaze series.
 *
 * Not wired into any panel yet: callers mount it with
 * createPorcelainCollectionShelf() / appendPorcelainCollectionShelf().
 * Series filtering is in-memory only; this module never reads or writes
 * browser storage of any kind. Artwork renders in original colour
 * (filter: none). DOM is built with createElement + textContent only.
 */

import { t, tInLocale } from '../locales/i18n.js';
import {
  PORCELAIN_COLLECTION_ASSET_BASE,
  listPorcelainCollectionObjects,
  listPorcelainCollectionSeries
} from '../core/porcelainCollectionCatalog.js';

export const PORCELAIN_COLLECTION_SHELF_TESTID = 'porcelain-collection-shelf';
export const PORCELAIN_COLLECTION_SHELF_ALL = 'all';
const STYLE_ID = 'porcelain-collection-shelf-styles-v1';

export const PORCELAIN_COLLECTION_SHELF_COPY_KEYS = Object.freeze({
  title: 'PORCELAIN_COLLECTION_SHELF_TITLE',
  subtitle: 'PORCELAIN_COLLECTION_SHELF_SUBTITLE',
  filterLabel: 'PORCELAIN_COLLECTION_SHELF_FILTER_LABEL',
  filterAll: 'PORCELAIN_COLLECTION_SHELF_FILTER_ALL',
  count: 'PORCELAIN_COLLECTION_SHELF_COUNT',
  seriesCount: 'PORCELAIN_COLLECTION_SHELF_SERIES_COUNT',
  regionLabel: 'PORCELAIN_COLLECTION_SHELF_REGION_LABEL',
  itemAlt: 'PORCELAIN_COLLECTION_SHELF_ITEM_ALT'
});

const K = PORCELAIN_COLLECTION_SHELF_COPY_KEYS;

const SHELF_CSS = `
    .porcelain-collection-shelf {
      margin: 4px 0 10px;
      padding: 12px;
      border-radius: 14px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.62);
      -webkit-backdrop-filter: blur(14px);
      backdrop-filter: blur(14px);
      color: rgba(58, 46, 32, 0.92);
    }
    .porcelain-collection-shelf__title {
      margin: 0 0 4px;
      font-size: 0.98rem;
      letter-spacing: 0.02em;
      color: rgba(58, 46, 32, 0.92);
    }
    .porcelain-collection-shelf__subtitle {
      margin: 0 0 10px;
      font-size: 0.82rem;
      line-height: 1.45;
      color: rgba(84, 70, 52, 0.82);
    }
    .porcelain-collection-shelf__filters {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0 0 8px;
    }
    .porcelain-collection-shelf__filter {
      appearance: none;
      border: 1px solid rgba(139, 115, 85, 0.28);
      border-radius: 999px;
      padding: 4px 10px;
      font: inherit;
      font-size: 0.78rem;
      color: rgba(58, 46, 32, 0.88);
      background: rgba(255, 252, 245, 0.5);
      cursor: pointer;
      transition: background-color 160ms ease, border-color 160ms ease;
    }
    .porcelain-collection-shelf__filter[aria-pressed="true"] {
      border-color: rgba(139, 115, 85, 0.6);
      background: rgba(232, 214, 184, 0.62);
    }
    .porcelain-collection-shelf__filter:focus-visible {
      outline: 2px solid rgba(139, 115, 85, 0.55);
      outline-offset: 2px;
    }
    .porcelain-collection-shelf__count {
      margin: 0 0 10px;
      font-size: 0.78rem;
      color: rgba(84, 70, 52, 0.82);
    }
    .porcelain-collection-shelf__series {
      margin: 0 0 14px;
    }
    .porcelain-collection-shelf__series-title {
      margin: 0 0 2px;
      font-size: 0.9rem;
      font-weight: 600;
      color: rgba(58, 46, 32, 0.92);
    }
    .porcelain-collection-shelf__series-desc {
      margin: 0 0 8px;
      font-size: 0.78rem;
      line-height: 1.4;
      color: rgba(84, 70, 52, 0.8);
    }
    .porcelain-collection-shelf__grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
      gap: 10px;
    }
    .porcelain-collection-shelf__card {
      min-width: 0;
      padding: 8px;
      border-radius: 12px;
      border: 1px solid rgba(139, 115, 85, 0.14);
      background: rgba(255, 252, 245, 0.62);
      text-align: center;
    }
    .porcelain-collection-shelf__art {
      display: block;
      width: 96px;
      height: 96px;
      max-width: 100%;
      margin: 0 auto;
      object-fit: contain;
      filter: none;
      opacity: 1;
      mix-blend-mode: normal;
    }
    .porcelain-collection-shelf__name {
      margin: 6px 0 2px;
      font-size: 0.8rem;
      line-height: 1.35;
      color: rgba(58, 46, 32, 0.92);
    }
    .porcelain-collection-shelf__desc {
      margin: 0;
      font-size: 0.74rem;
      line-height: 1.4;
      color: rgba(84, 70, 52, 0.8);
    }
    @media (prefers-reduced-motion: reduce) {
      .porcelain-collection-shelf__filter {
        transition: none;
      }
    }
  `;

function injectStyles(doc) {
  if (!doc || typeof doc.getElementById !== 'function' || doc.getElementById(STYLE_ID)) return;
  if (typeof doc.createElement !== 'function') return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = SHELF_CSS;
  (doc.head ?? doc.body ?? null)?.appendChild?.(style);
}

function fill(template, values) {
  let out = String(template ?? '');
  for (const [name, value] of Object.entries(values)) {
    out = out.replaceAll(`{${name}}`, String(value));
  }
  return out;
}

function safeSrc(item) {
  const src = typeof item?.src === 'string' ? item.src : '';
  if (src.startsWith(PORCELAIN_COLLECTION_ASSET_BASE)) return src;
  const file = typeof item?.file === 'string' ? item.file : '';
  return file ? PORCELAIN_COLLECTION_ASSET_BASE + file : '';
}

function resolveTranslator(options) {
  if (typeof options.translate === 'function') return options.translate;
  if (typeof options.locale === 'string' && options.locale) {
    const locale = options.locale;
    return (key) => tInLocale(locale, key);
  }
  return t;
}

function el(doc, tag, className, testid) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (testid) node.dataset.testid = testid;
  return node;
}

/**
 * Build the read-only porcelain keepsake shelf.
 *
 * @param {{
 *   document?: Document,
 *   locale?: string,
 *   translate?: (key: string) => string,
 *   initialSeriesId?: string
 * }} [options]
 * @returns {HTMLElement}
 */
export function createPorcelainCollectionShelf(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const doc = opts.document ?? globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new Error('createPorcelainCollectionShelf: no document available');
  }
  injectStyles(doc);
  const translate = resolveTranslator(opts);

  const series = listPorcelainCollectionSeries();
  const objects = listPorcelainCollectionObjects();
  const seriesIds = new Set(series.map((s) => s.id));
  let active =
    typeof opts.initialSeriesId === 'string' && seriesIds.has(opts.initialSeriesId)
      ? opts.initialSeriesId
      : PORCELAIN_COLLECTION_SHELF_ALL;

  const root = el(doc, 'section', 'porcelain-collection-shelf', PORCELAIN_COLLECTION_SHELF_TESTID);
  root.setAttribute('aria-label', translate(K.regionLabel));
  root.dataset.porcelainCollectionShelf = 'true';
  root.dataset.activeSeries = active;
  root.dataset.originalColor = 'true';

  const title = el(doc, 'h3', 'porcelain-collection-shelf__title', 'porcelain-collection-shelf-title');
  title.textContent = translate(K.title);
  const subtitle = el(doc, 'p', 'porcelain-collection-shelf__subtitle', 'porcelain-collection-shelf-subtitle');
  subtitle.textContent = fill(translate(K.subtitle), { count: objects.length });

  const filters = el(doc, 'div', 'porcelain-collection-shelf__filters', 'porcelain-collection-shelf-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', translate(K.filterLabel));

  const count = el(doc, 'p', 'porcelain-collection-shelf__count', 'porcelain-collection-shelf-count');
  count.setAttribute('aria-live', 'polite');

  const body = el(doc, 'div', 'porcelain-collection-shelf__body', 'porcelain-collection-shelf-body');

  /** @type {Map<string, HTMLElement>} */
  const buttons = new Map();

  function makeFilterButton(id, label) {
    const btn = el(doc, 'button', 'porcelain-collection-shelf__filter', `porcelain-collection-shelf-filter-${id}`);
    btn.setAttribute('type', 'button');
    btn.dataset.seriesId = id;
    btn.textContent = label;
    btn.addEventListener('click', () => setActive(id));
    buttons.set(id, btn);
    filters.appendChild(btn);
  }

  makeFilterButton(
    PORCELAIN_COLLECTION_SHELF_ALL,
    fill(translate(K.filterAll), { count: objects.length })
  );
  for (const s of series) {
    makeFilterButton(s.id, `${translate(s.titleKey)} (${s.count})`);
  }

  function card(item) {
    const li = el(doc, 'li', 'porcelain-collection-shelf__card', 'porcelain-collection-shelf-card');
    li.dataset.objectId = item.id;
    li.dataset.seriesId = item.seriesId;

    const name = translate(item.nameKey);
    const img = el(doc, 'img', 'porcelain-collection-shelf__art', 'porcelain-collection-shelf-art');
    img.setAttribute('src', safeSrc(item));
    img.setAttribute('alt', fill(translate(K.itemAlt), { name }));
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('draggable', 'false');
    img.style.filter = 'none';

    const nameEl = el(doc, 'p', 'porcelain-collection-shelf__name');
    nameEl.textContent = name;
    const descEl = el(doc, 'p', 'porcelain-collection-shelf__desc');
    descEl.textContent = translate(item.descriptionKey);
    li.append(img, nameEl, descEl);
    return li;
  }

  function seriesSection(s) {
    const items = objects.filter((item) => item.seriesId === s.id);
    const section = el(doc, 'section', 'porcelain-collection-shelf__series', 'porcelain-collection-shelf-series');
    section.dataset.seriesId = s.id;
    const headingId = `porcelain-collection-shelf-series-${s.id}-title`;
    const h = el(doc, 'h4', 'porcelain-collection-shelf__series-title');
    h.id = headingId;
    h.textContent = `${translate(s.titleKey)} · ${fill(translate(K.seriesCount), { count: items.length })}`;
    section.setAttribute('aria-labelledby', headingId);
    const d = el(doc, 'p', 'porcelain-collection-shelf__series-desc');
    d.textContent = translate(s.descriptionKey);
    const grid = el(doc, 'ul', 'porcelain-collection-shelf__grid');
    grid.setAttribute('role', 'list');
    for (const item of items) grid.appendChild(card(item));
    section.append(h, d, grid);
    return section;
  }

  function render() {
    body.replaceChildren();
    const shown = active === PORCELAIN_COLLECTION_SHELF_ALL ? series : series.filter((s) => s.id === active);
    let visible = 0;
    for (const s of shown) {
      visible += objects.filter((item) => item.seriesId === s.id).length;
      body.appendChild(seriesSection(s));
    }
    count.textContent = fill(translate(K.count), { count: visible, total: objects.length });
    root.dataset.activeSeries = active;
    root.dataset.visibleCount = String(visible);
    for (const [id, btn] of buttons) {
      btn.setAttribute('aria-pressed', id === active ? 'true' : 'false');
    }
  }

  function setActive(id) {
    active = id === PORCELAIN_COLLECTION_SHELF_ALL || seriesIds.has(id) ? id : PORCELAIN_COLLECTION_SHELF_ALL;
    render();
  }

  root.append(title, subtitle, filters, count, body);
  render();
  return root;
}

function findMountedShelf(container) {
  const kids = Array.from(container.children ?? []);
  for (const kid of kids) {
    if (kid?.dataset?.testid === PORCELAIN_COLLECTION_SHELF_TESTID) return kid;
  }
  if (typeof container.querySelector === 'function') {
    return container.querySelector(`[data-testid="${PORCELAIN_COLLECTION_SHELF_TESTID}"]`);
  }
  return null;
}

/**
 * Mount the shelf into a container. Idempotent: if the container already holds
 * a porcelain shelf, the existing node is returned and nothing is added.
 *
 * @param {HTMLElement | null | undefined} container
 * @param {Parameters<typeof createPorcelainCollectionShelf>[0]} [options]
 * @returns {HTMLElement | null}
 */
export function appendPorcelainCollectionShelf(container, options = {}) {
  if (!container || typeof container.appendChild !== 'function') return null;
  try {
    const existing = findMountedShelf(container);
    if (existing) return existing;
    const doc = options?.document ?? container.ownerDocument ?? globalThis.document;
    const shelf = createPorcelainCollectionShelf({ ...(options ?? {}), document: doc });
    container.appendChild(shelf);
    return shelf;
  } catch {
    return null;
  }
}
