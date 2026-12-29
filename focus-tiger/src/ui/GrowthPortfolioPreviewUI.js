/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K1a — Personal Growth Portfolio / "My Year of Becoming" preview modal.
 *
 * Warm rice-paper frosted glass, restrained editorial layout. Lets the user
 * switch the time range and keep or hide each entry. Private by default:
 * nothing is checked until the user checks it, and the selection lives only
 * in memory. Export / share actions are reserved for T147-K2 through the
 * optional callbacks onExportPng / onExportPdf / onShare; when a callback is
 * missing its button is not rendered. No storage writes, no network.
 *
 * Not mounted anywhere yet: the entry point is wired by T147-K2.
 */

import { getLocale } from '../locales/i18n.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/growth-portfolio.json' with { type: 'json' };
import {
  ensureQuietWisdomEntryStyles,
  openQuietWisdomCollectionEntry,
  quietWisdomEntryText
} from './quietWisdomCollectionEntry.js';
import { openQuietWisdomCardModal } from './QuietWisdomCardModalUI.js';
import {
  mountPortfolioClarityAndCapabilityCards,
  PORTFOLIO_REVIEW_CARDS_CLASS,
  PORTFOLIO_REVIEW_CARDS_STYLE_TEXT
} from './portfolioClarityAndCapabilityMount.js';
import {
  aggregateGrowthPortfolio,
  clearPortfolioSelection,
  createPortfolioSelection,
  getSelectedPortfolioItems,
  prunePortfolioSelection,
  selectAllPortfolioItems,
  togglePortfolioItem
} from '../core/growthPortfolio/index.js';
import {
  GROWTH_PORTFOLIO_RANGES,
  normalizeGrowthPortfolioRange
} from '../core/growthPortfolio/growthPortfolioTimeRange.js';

export const GROWTH_PORTFOLIO_MODAL_ID = 'growth-portfolio-preview';
const STYLE_ID = GROWTH_PORTFOLIO_MODAL_ID + '-style';
const S = '#' + GROWTH_PORTFOLIO_MODAL_ID;

const RANGE_KEYS = Object.freeze({
  last30Days: 'RANGE_LAST_30_DAYS',
  thisSeason: 'RANGE_THIS_SEASON',
  thisYear: 'RANGE_THIS_YEAR'
});

const SOURCE_KEYS = Object.freeze({
  innerCapability: 'SOURCE_INNER_CAPABILITY',
  quietReflection: 'SOURCE_QUIET_REFLECTION',
  innerMirror: 'SOURCE_INNER_MIRROR',
  growthJournal: 'SOURCE_GROWTH_JOURNAL',
  customRitual: 'SOURCE_CUSTOM_RITUAL',
  practiceSession: 'SOURCE_PRACTICE_SESSION',
  clarityMoment: 'SOURCE_CLARITY_MOMENT',
  quietWisdomCard: 'SOURCE_QUIET_WISDOM_CARD'
});

export const GROWTH_PORTFOLIO_STYLE_TEXT = `
${S} {
  position: absolute;
  width: 100vw;
  height: 100dvh;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  box-sizing: border-box;
  background: rgba(92, 67, 48, 0.16);
  font-family: inherit;
}
${S} .growth-portfolio__panel {
  position: relative;
  width: min(760px, 100%);
  max-height: calc(100vh - 64px);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 28px 32px 24px;
  border-radius: 22px;
  border: 1px solid rgba(139, 115, 85, 0.18);
  background: rgba(255, 252, 245, 0.90);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 18px 48px rgba(92, 67, 48, 0.16);
  color: #4a3a28;
}
${S} .growth-portfolio__eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(122, 96, 64, 0.78);
}
${S} .growth-portfolio__title {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 28px;
  font-weight: 500;
  line-height: 1.25;
  color: #4a3a28;
}
${S} .growth-portfolio__privacy {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(74, 58, 40, 0.72);
}
${S} .growth-portfolio__close {
  position: absolute;
  top: 14px;
  right: 16px;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
${S} .growth-portfolio__ranges {
  display: flex;
  gap: 8px;
  margin: 18px 0 10px;
  flex-wrap: wrap;
}
${S} .growth-portfolio__range {
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  font-size: 13px;
  cursor: pointer;
}
${S} .growth-portfolio__range[aria-pressed='true'] {
  background: ${PRIMARY_BTN_BG};
  border-color: ${PRIMARY_BTN_BORDER};
  color: ${PRIMARY_BTN_TEXT};
}
${S} .growth-portfolio__toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 13px;
  color: rgba(74, 58, 40, 0.78);
}
${S} .growth-portfolio__toolbar-spacer { flex: 1; }
${S} .growth-portfolio__link {
  border: none;
  background: transparent;
  color: rgba(122, 96, 64, 0.95);
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
  padding: 2px 4px;
}
${S} .growth-portfolio__list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}
${S} .growth-portfolio__group-title {
  margin: 14px 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: rgba(122, 96, 64, 0.9);
}
${S} .growth-portfolio__item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 10px 12px;
  margin-bottom: 6px;
  border-radius: 14px;
  border: 1px solid rgba(139, 115, 85, 0.16);
  background: rgba(248, 243, 234, 0.7);
  cursor: pointer;
}
${S} .growth-portfolio__item[data-kept='false'] { opacity: 0.72; }
${S} .growth-portfolio__check { margin-top: 3px; accent-color: rgb(142, 110, 33); }
${S} .growth-portfolio__item-title {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #4a3a28;
}
${S} .growth-portfolio__item-body {
  margin: 2px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(74, 58, 40, 0.76);
}
${S} .growth-portfolio__item-date {
  margin: 2px 0 0;
  font-size: 12px;
  color: rgba(74, 58, 40, 0.58);
}
${S} .growth-portfolio__empty {
  margin: 28px 8px;
  text-align: center;
  font-size: 14px;
  line-height: 1.6;
  color: rgba(74, 58, 40, 0.7);
}
${S} .growth-portfolio__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
  flex-wrap: wrap;
}
${S} .growth-portfolio__primary,
${S} .growth-portfolio__secondary {
  padding: 9px 18px;
  border-radius: 999px;
  font-size: 14px;
  cursor: pointer;
}
${S} .growth-portfolio__primary {
  border: 1px solid ${PRIMARY_BTN_BORDER};
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
}
${S} .growth-portfolio__secondary {
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
}
${S} button:disabled { opacity: 0.5; cursor: default; }
${PORTFOLIO_REVIEW_CARDS_STYLE_TEXT}
${S}:lang(ja),
${S}:lang(ja) * {
  word-break: auto-phrase;
  overflow-wrap: anywhere;
  line-break: strict;
}
${S} .growth-portfolio__eyebrow:lang(ja) { letter-spacing: 0.04em; text-transform: none; }
`;

/** @param {string} key @param {string} locale @param {Record<string, string | number>} [vars] */
export function growthPortfolioText(key, locale, vars) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const name = 'GROWTH_PORTFOLIO_' + key;
  let text = slice[lang][name] ?? slice.en[name] ?? '';
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.split('{' + k + '}').join(String(v));
  }
  return text;
}

function formatDate(iso, locale) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(locale || 'en', { year: 'numeric', month: 'short', day: 'numeric' }).format(d);
  } catch {
    return String(iso || '').slice(0, 10);
  }
}

/** @type {null | GrowthPortfolioPreviewUI} */
let activeModal = null;

export class GrowthPortfolioPreviewUI {
  /** @param {object} [defaults] */
  constructor(defaults = {}) {
    this.defaults = defaults;
    this.root = null;
    this._close = null;
  }

  isPreviewOpen() {
    return Boolean(this.root);
  }

  /** @param {object} [overrides] */
  open(overrides = {}) {
    this.close();
    activeModal?.close();
    const opts = { ...this.defaults, ...overrides };
    const doc = opts.doc ?? (typeof document !== 'undefined' ? document : null);
    if (!doc?.body) return null;

    let localeOverride = null;
    const locale = () => {
      if (localeOverride) return localeOverride;
      if (opts.locale) return opts.locale;
      try {
        return getLocale() || 'en';
      } catch {
        return 'en';
      }
    };
    const tr = (key, vars) => growthPortfolioText(key, locale(), vars);
    const aggregate = typeof opts.aggregate === 'function' ? opts.aggregate : aggregateGrowthPortfolio;
    const nowOf = () => (typeof opts.now === 'function' ? opts.now() : opts.now);

    if (!doc.getElementById?.(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = GROWTH_PORTFOLIO_STYLE_TEXT;
      (doc.head || doc.body).appendChild(style);
    }

    const previousFocus = doc.activeElement || null;
    const el = (tag, className = '', testid = '') => {
      const node = doc.createElement(tag);
      node.className = className;
      if (testid) node.dataset.testid = testid;
      return node;
    };

    const root = el('div');
    root.id = GROWTH_PORTFOLIO_MODAL_ID;
    root.dataset.testid = 'growth-portfolio-modal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.style.zIndex = String(Z.SUPPORT_MODAL);

    const panel = el('div', 'growth-portfolio__panel', 'growth-portfolio-panel');
    const closeButton = el('button', 'growth-portfolio__close', 'growth-portfolio-close');
    closeButton.type = 'button';
    closeButton.textContent = '×';
    const eyebrow = el('p', 'growth-portfolio__eyebrow', 'growth-portfolio-subtitle');
    const title = el('h2', 'growth-portfolio__title', 'growth-portfolio-title');
    title.id = GROWTH_PORTFOLIO_MODAL_ID + '-title';
    root.setAttribute('aria-labelledby', title.id);
    const privacy = el('p', 'growth-portfolio__privacy', 'growth-portfolio-privacy');
    privacy.id = GROWTH_PORTFOLIO_MODAL_ID + '-privacy';
    root.setAttribute('aria-describedby', privacy.id);

    const ranges = el('div', 'growth-portfolio__ranges', 'growth-portfolio-ranges');
    ranges.setAttribute('role', 'group');
    /** @type {Record<string, any>} */
    const rangeButtons = {};
    for (const range of GROWTH_PORTFOLIO_RANGES) {
      const b = el('button', 'growth-portfolio__range', 'growth-portfolio-range-' + range);
      b.type = 'button';
      b.dataset.range = range;
      rangeButtons[range] = b;
      ranges.appendChild(b);
    }

    const toolbar = el('div', 'growth-portfolio__toolbar');
    const count = el('span', 'growth-portfolio__count', 'growth-portfolio-count');
    count.setAttribute('aria-live', 'polite');
    const spacer = el('span', 'growth-portfolio__toolbar-spacer');
    const selectAll = el('button', 'growth-portfolio__link', 'growth-portfolio-select-all');
    selectAll.type = 'button';
    const clearAll = el('button', 'growth-portfolio__link', 'growth-portfolio-clear');
    clearAll.type = 'button';
    toolbar.append(count, spacer, selectAll, clearAll);

    const list = el('div', 'growth-portfolio__list', 'growth-portfolio-list');

    const actions = el('div', 'growth-portfolio__actions', 'growth-portfolio-actions');
    const actionSpecs = [
      ['png', 'onExportPng', 'EXPORT_PNG', false],
      ['pdf', 'onExportPdf', 'EXPORT_PDF', false],
      ['share', 'onShare', 'SHARE', true]
    ];
    /** @type {Array<{ node: any, cb: Function, key: string }>} */
    const actionButtons = [];
    for (const [id, prop, key, primary] of actionSpecs) {
      if (typeof opts[prop] !== 'function') continue;
      const b = el('button', primary ? 'growth-portfolio__primary' : 'growth-portfolio__secondary', 'growth-portfolio-' + id);
      b.type = 'button';
      actions.appendChild(b);
      actionButtons.push({ node: b, cb: opts[prop], key });
    }

    ensureQuietWisdomEntryStyles(doc);
    const collectionActions = el('div', 'ft-quiet-wisdom-entry-actions', 'growth-portfolio-quiet-wisdom-actions');
    const viewCollection = el('button', 'ft-quiet-wisdom-entry-secondary', 'growth-portfolio-quiet-wisdom-view');
    viewCollection.type = 'button';
    const writeCard = el('button', 'ft-quiet-wisdom-entry-secondary', 'growth-portfolio-quiet-wisdom-write');
    writeCard.type = 'button';
    const collectionStatus = el('p', 'ft-quiet-wisdom-entry-status', 'growth-portfolio-quiet-wisdom-status');
    collectionStatus.setAttribute('role', 'status');
    collectionStatus.setAttribute('aria-live', 'polite');
    collectionActions.append(viewCollection, writeCard, collectionStatus);

    const reviewCardsHost = el('div', PORTFOLIO_REVIEW_CARDS_CLASS, 'growth-portfolio-review-cards');
    panel.append(closeButton, eyebrow, title, privacy, ranges, collectionActions, toolbar, list, reviewCardsHost, actions);
    root.appendChild(panel);
    doc.body.appendChild(root);

    let closed = false;
    let range = normalizeGrowthPortfolioRange(opts.range);
    let portfolio = null;
    let selection = createPortfolioSelection();
    let popEscape = () => {};

    const buildPortfolio = () => {
      try {
        portfolio = aggregate({
          range,
          now: nowOf(),
          storage: opts.storage,
          locale: locale(),
          readers: opts.readers,
          readClarityMoments: opts.readClarityMoments,
          readQuietWisdomCards: opts.readQuietWisdomCards,
          ...(opts.quietWisdomStore !== undefined ? { quietWisdomStore: opts.quietWisdomStore } : {})
        });
      } catch {
        portfolio = { range, items: [], groups: [], excludedCrisis: 0, privateByDefault: true };
      }
      if (!portfolio || !Array.isArray(portfolio.items)) {
        portfolio = { range, items: [], groups: [], excludedCrisis: 0, privateByDefault: true };
      }
    };

    const payload = () => ({
      range,
      portfolio,
      selectedItems: getSelectedPortfolioItems(portfolio, selection)
    });

    const itemTitle = (item) => {
      if (item.source === 'practiceSession') {
        const minutes = item.meta?.minutes;
        return minutes ? tr('PRACTICE_DAY_MINUTES', { minutes }) : tr('PRACTICE_DAY');
      }
      return item.title || item.body || '';
    };

    const renderList = () => {
      list.textContent = '';
      while (list.children.length) list.children[0].remove();
      const items = portfolio.items;
      const selected = getSelectedPortfolioItems(portfolio, selection);
      count.textContent = tr('SELECTED_COUNT', { selected: selected.length, total: items.length });
      selectAll.disabled = items.length === 0 || selected.length === items.length;
      clearAll.disabled = selected.length === 0;
      for (const { node } of actionButtons) node.disabled = selected.length === 0;
      toolbar.hidden = items.length === 0;
      if (!items.length) {
        const empty = el('p', 'growth-portfolio__empty', 'growth-portfolio-empty');
        empty.textContent = tr('EMPTY');
        list.appendChild(empty);
        return;
      }
      const groups = Array.isArray(portfolio.groups) && portfolio.groups.length
        ? portfolio.groups
        : [{ source: 'other', items }];
      for (const group of groups) {
        const h = el('h3', 'growth-portfolio__group-title', 'growth-portfolio-group-' + group.source);
        h.textContent = tr(SOURCE_KEYS[group.source] || 'SOURCE_OTHER');
        list.appendChild(h);
        for (const item of group.items) {
          const kept = selection.has(item.id);
          const row = el('label', 'growth-portfolio__item', 'growth-portfolio-item');
          row.dataset.itemId = item.id;
          row.dataset.source = item.source;
          row.dataset.kept = String(kept);
          const box = el('input', 'growth-portfolio__check', 'growth-portfolio-check');
          box.type = 'checkbox';
          box.checked = kept;
          box.dataset.itemId = item.id;
          box.setAttribute('aria-label', tr('KEEP_ITEM'));
          box.addEventListener('change', () => {
            selection = togglePortfolioItem(selection, item.id);
            renderList();
          });
          const textWrap = el('div', 'growth-portfolio__item-text');
          const t = el('p', 'growth-portfolio__item-title');
          t.textContent = itemTitle(item);
          textWrap.appendChild(t);
          if (item.body && item.title && item.source !== 'practiceSession') {
            const b = el('p', 'growth-portfolio__item-body');
            b.textContent = item.body;
            textWrap.appendChild(b);
          }
          const date = el('p', 'growth-portfolio__item-date');
          date.textContent = formatDate(item.at, locale());
          textWrap.appendChild(date);
          row.append(box, textWrap);
          list.appendChild(row);
        }
      }
    };

    const refreshTexts = () => {
      root.setAttribute('lang', locale());
      eyebrow.textContent = tr('SUBTITLE');
      title.textContent = tr('TITLE');
      privacy.textContent = tr('PRIVACY');
      closeButton.setAttribute('aria-label', tr('CLOSE'));
      ranges.setAttribute('aria-label', tr('RANGE_LABEL'));
      for (const r of GROWTH_PORTFOLIO_RANGES) {
        rangeButtons[r].textContent = tr(RANGE_KEYS[r]);
        rangeButtons[r].setAttribute('aria-pressed', String(r === range));
      }
      collectionActions.setAttribute('lang', locale());
      viewCollection.textContent = quietWisdomEntryText('VIEW', locale());
      writeCard.textContent = quietWisdomEntryText('WRITE', locale());
      selectAll.textContent = tr('SELECT_ALL');
      clearAll.textContent = tr('CLEAR');
      for (const { node, key } of actionButtons) node.textContent = tr(key);
      try { reviewCards?.setLocale(locale()); } catch { /* cards never break the preview */ }
    };

    const setRange = (next) => {
      if (closed) return;
      range = normalizeGrowthPortfolioRange(next);
      buildPortfolio();
      selection = prunePortfolioSelection(portfolio, selection);
      refreshTexts();
      renderList();
    };

    for (const r of GROWTH_PORTFOLIO_RANGES) {
      rangeButtons[r].addEventListener('click', () => setRange(r));
    }
    selectAll.addEventListener('click', () => {
      selection = selectAllPortfolioItems(portfolio);
      renderList();
    });
    clearAll.addEventListener('click', () => {
      selection = clearPortfolioSelection();
      renderList();
    });
    for (const { node, cb } of actionButtons) {
      node.addEventListener('click', () => {
        if (closed) return;
        const data = payload();
        if (!data.selectedItems.length) return;
        try {
          cb(data);
        } catch {
          /* reserved callbacks must never break the preview */
        }
      });
    }

    /** @type {any} */
    let reviewCards = null;
    try {
      reviewCards = mountPortfolioClarityAndCapabilityCards({
        doc,
        container: reviewCardsHost,
        locale: locale(),
        storage: opts.storage,
        now: opts.now,
        readClarityWeeklyRecords: opts.readClarityWeeklyRecords,
        readInnerCapabilityTimeline: opts.readInnerCapabilityTimeline,
        clarityCardFactory: opts.clarityWeeklyCardFactory,
        capabilityCardFactory: opts.capabilityTimelineCardFactory
      });
    } catch {
      reviewCards = null;
    }

    /** @type {any} */
    let collectionEntry = null;
    /** @type {any} */
    let cardEditor = null;

    const refreshPortfolio = () => {
      if (closed) return;
      buildPortfolio();
      selection = prunePortfolioSelection(portfolio, selection);
      refreshTexts();
      renderList();
    };

    const openCardEditor = (parentEntry = null) => {
      if (closed) return null;
      try {
        cardEditor?.close?.();
        const editor = openQuietWisdomCardModal({
          doc,
          locale: locale(),
          quietWisdomStore: opts.quietWisdomStore,
          showCollection: false,
          deps: opts.quietWisdomDeps,
          onCollectionChanged: refreshPortfolio,
          onClose: () => {
            cardEditor = null;
            refreshPortfolio();
            if (parentEntry && parentEntry.isCollectionOpen()) parentEntry.refresh();
          }
        });
        cardEditor = editor;
        if (!editor) collectionStatus.textContent = quietWisdomEntryText('UNAVAILABLE', locale());
        return editor;
      } catch {
        cardEditor = null;
        collectionStatus.textContent = quietWisdomEntryText('UNAVAILABLE', locale());
        return null;
      }
    };

    const openCollection = () => {
      if (closed) return null;
      collectionStatus.textContent = '';
      if (collectionEntry && collectionEntry.isCollectionOpen()) return collectionEntry;
      try {
        collectionEntry = openQuietWisdomCollectionEntry({
          doc,
          store: opts.quietWisdomStore,
          locale,
          onChanged: refreshPortfolio,
          onClose: () => {
            collectionEntry = null;
          },
          onWrite: (entry) => openCardEditor(entry)
        });
      } catch {
        collectionEntry = null;
      }
      if (!collectionEntry) collectionStatus.textContent = quietWisdomEntryText('UNAVAILABLE', locale());
      return collectionEntry;
    };

    viewCollection.addEventListener('click', () => {
      try { viewCollection.focus?.({ preventScroll: true }); } catch { /* ignore */ }
      openCollection();
    });
    writeCard.addEventListener('click', () => { openCardEditor(null); });

    const close = () => {
      if (closed) return;
      closed = true;
      try { cardEditor?.close?.(); } catch { /* ignore */ }
      cardEditor = null;
      try { collectionEntry?.destroy(); } catch { /* ignore */ }
      collectionEntry = null;
      try { reviewCards?.destroy(); } catch { /* ignore */ }
      reviewCards = null;
      popEscape();
      root.remove();
      this.root = null;
      this._close = null;
      if (activeModal === this) activeModal = null;
      try {
        previousFocus?.focus?.();
      } catch {
        /* ignore */
      }
      try {
        opts.onClose?.();
      } catch {
        /* ignore */
      }
    };

    closeButton.addEventListener('click', close);
    root.addEventListener('click', (event) => {
      if (event?.target === root) close();
    });
    popEscape = pushOverlayEscapeLayer({ id: GROWTH_PORTFOLIO_MODAL_ID, dismiss: close });

    this.root = root;
    this._close = close;
    activeModal = this;

    buildPortfolio();
    refreshTexts();
    renderList();
    try {
      closeButton.focus?.();
    } catch {
      /* ignore */
    }

    return {
      root,
      close,
      setRange,
      openCollection,
      openQuietWisdomCard: () => openCardEditor(null),
      refreshPortfolio,
      getRange: () => range,
      getPortfolio: () => portfolio,
      getSelectedItems: () => getSelectedPortfolioItems(portfolio, selection),
      refreshTexts: () => {
        refreshTexts();
        renderList();
      },
      setLocale: (next) => {
        if (closed) return;
        localeOverride = typeof next === 'string' && next ? next : null;
        buildPortfolio();
        refreshTexts();
        renderList();
      },
      refreshReviewCards: () => {
        if (closed) return;
        try { reviewCards?.refresh(); } catch { /* ignore */ }
      }
    };
  }

  close() {
    this._close?.();
  }

  destroy() {
    this.close();
  }
}

/** @param {object} [opts] */
export function openGrowthPortfolioPreview(opts = {}) {
  return new GrowthPortfolioPreviewUI().open(opts);
}

export function closeGrowthPortfolioPreview() {
  activeModal?.close();
}
