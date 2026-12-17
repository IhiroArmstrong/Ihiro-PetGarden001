/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home v2 feature-panel hover help (distinct from #onboarding-hint-help).
 * Opacity-only hide keeps title layout stable; host :hover or the ? :focus-visible reveals.
 */

import { t } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';

export const FEATURE_PANEL_HOVER_HELP_STYLE_ID = 'ft-feature-panel-hover-help-styles-v1';
export const FEATURE_PANEL_HOVER_HELP_HOST_CLASS = 'ft-feature-panel-hover-help-host';
export const FEATURE_PANEL_HOVER_HELP_BTN_CLASS = 'ft-feature-panel-hover-help';
export const FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS = 'ft-home-v2-design-card__title-row';
export const FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS =
  'ft-feature-panel-hover-help-host--corner';
export const FEATURE_PANEL_HOVER_HELP_CORNER_CLEAR_STREAK_CLASS =
  'ft-feature-panel-hover-help-host--corner-clear-streak';

export const FEATURE_PANEL_HOVER_HELP_DEFAULT_TITLE_SELECTOR =
  '.ft-home-v2-design-card__title';

/**
 * @returns {void}
 */
export function ensureFeaturePanelHoverHelpStyles(doc = document) {
  if (typeof doc === 'undefined' || !doc?.head) return;
  if (doc.getElementById(FEATURE_PANEL_HOVER_HELP_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = FEATURE_PANEL_HOVER_HELP_STYLE_ID;
  style.textContent = `
    .${FEATURE_PANEL_HOVER_HELP_HOST_CLASS} .${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS} {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0 0 8px;
    }
    .${FEATURE_PANEL_HOVER_HELP_HOST_CLASS} .${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS} .ft-home-v2-design-card__title,
    .${FEATURE_PANEL_HOVER_HELP_HOST_CLASS} .${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS} > :not(.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}) {
      margin: 0;
      flex: 1 1 auto;
      min-width: 0;
    }
    .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS} {
      flex: 0 0 22px;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 1px solid rgba(118, 148, 168, 0.38);
      background: rgba(218, 232, 240, 0.52);
      color: rgba(62, 88, 102, 0.82);
      font-size: 12px;
      font-weight: 650;
      line-height: 1;
      cursor: pointer;
      padding: 0;
      opacity: 0;
      pointer-events: none;
      transition: opacity 160ms ease, filter 120ms ease, transform 120ms ease;
    }
    .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}__mark {
      display: block;
      line-height: 22px;
      text-align: center;
    }
    .${FEATURE_PANEL_HOVER_HELP_HOST_CLASS}:hover .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS},
    .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}:focus-visible {
      opacity: 1;
      pointer-events: auto;
    }
    .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}:hover {
      filter: brightness(1.04);
    }
    .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}:active {
      transform: scale(0.96);
    }
    /* Touch / no-hover pointers cannot hover: keep the title-bar ? visible and tappable. */
    @media (hover: none) {
      .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS} {
        opacity: 1;
        pointer-events: auto;
      }
    }
    .${FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS} {
      position: relative;
    }
    .${FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS} .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS} {
      position: absolute;
      top: 6px;
      right: 8px;
      flex: none;
      z-index: ${Z.LOCAL};
    }
    .${FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS}.${FEATURE_PANEL_HOVER_HELP_CORNER_CLEAR_STREAK_CLASS} .${FEATURE_PANEL_HOVER_HELP_BTN_CLASS} {
      right: 56px;
    }
  `;
  doc.head.appendChild(style);
}

/**
 * @param {HTMLElement} titleEl
 * @returns {HTMLElement}
 */
function ensureTitleRow(titleEl) {
  const closestRow = titleEl.closest?.(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
  if (closestRow) return closestRow;
  const slot = titleEl.parentElement;
  if (!slot) return titleEl;
  if (slot.classList?.contains?.(FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS)) {
    return slot;
  }
  const nested = slot.querySelector?.(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
  if (nested?.contains?.(titleEl)) return nested;
  const row = document.createElement('div');
  row.className = FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS;
  slot.insertBefore(row, titleEl);
  row.appendChild(titleEl);
  return row;
}

/**
 * @param {HTMLElement} host
 * @param {HTMLElement} keepRow
 */
function unwrapExtraTitleRows(host, keepRow) {
  const rows = [
    ...(host.querySelectorAll?.(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`) ?? [])
  ];
  for (const row of rows) {
    if (row === keepRow) continue;
    const parent = row.parentElement;
    if (!parent) continue;
    while (row.firstChild) parent.insertBefore(row.firstChild, row);
    row.remove?.();
  }
}

/**
 * @param {HTMLElement} host
 * @param {HTMLElement} keepBtn
 */
function removeExtraHoverHelpButtons(host, keepBtn) {
  const extras = [
    ...(host.querySelectorAll?.(`.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}`) ?? [])
  ];
  for (const extra of extras) {
    if (extra === keepBtn) continue;
    extra.remove?.();
  }
}

/**
 * @param {{
 *   host: HTMLElement,
 *   articleId: string,
 *   onOpenArticle: (articleId: string) => void,
 *   titleEl?: HTMLElement | null,
 *   titleSelector?: string,
 *   testId?: string,
 *   ariaLabel?: string,
 *   placement?: 'title' | 'corner',
 *   cornerClearStreak?: boolean,
 *   doc?: Document
 * }} opts
 * @returns {HTMLButtonElement | null}
 */
export function mountFeaturePanelHoverHelp({
  host,
  articleId,
  onOpenArticle,
  titleEl,
  titleSelector = FEATURE_PANEL_HOVER_HELP_DEFAULT_TITLE_SELECTOR,
  testId,
  ariaLabel,
  placement = 'title',
  cornerClearStreak = false,
  doc = document
}) {
  if (!host || typeof onOpenArticle !== 'function') return null;
  ensureFeaturePanelHoverHelpStyles(doc);
  host.classList.add(FEATURE_PANEL_HOVER_HELP_HOST_CLASS);

  if (placement === 'corner') {
    host.classList.add(FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS);
    if (cornerClearStreak) {
      host.classList.add(FEATURE_PANEL_HOVER_HELP_CORNER_CLEAR_STREAK_CLASS);
    }
    const anchorId = testId || `panel-hover-help-${host.id || 'panel'}`;
    let btn =
      host.querySelector?.(`.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}`) ||
      host.querySelector?.(`[data-testid="${anchorId}"]`);
    if (!btn) {
      btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = FEATURE_PANEL_HOVER_HELP_BTN_CLASS;
      const mark = doc.createElement('span');
      mark.className = `${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}__mark`;
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '?';
      btn.appendChild(mark);
      host.appendChild(btn);
    }
    removeExtraHoverHelpButtons(host, btn);
    btn.dataset.articleId = articleId;
    btn.dataset.testid = anchorId;
    btn.setAttribute(
      'aria-label',
      ariaLabel || t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA')
    );
    if (!btn.dataset.ftPanelHoverHelpBound) {
      btn.dataset.ftPanelHoverHelpBound = '1';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const id = btn.dataset.articleId || articleId;
        onOpenArticle(id);
      });
    }
    return btn;
  }

  const title =
    titleEl ||
    host.querySelector?.(titleSelector) ||
    host.querySelector?.(FEATURE_PANEL_HOVER_HELP_DEFAULT_TITLE_SELECTOR);
  if (!title) return null;

  const row = ensureTitleRow(title);
  unwrapExtraTitleRows(host, row);
  const anchorId = testId || `panel-hover-help-${host.id || 'panel'}`;
  let btn =
    row.querySelector?.(`.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}`) ||
    host.querySelector?.(`.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}`);
  if (!btn) {
    btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = FEATURE_PANEL_HOVER_HELP_BTN_CLASS;
    btn.dataset.testid = anchorId;
    btn.dataset.articleId = articleId;
    const mark = doc.createElement('span');
    mark.className = `${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}__mark`;
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '?';
    btn.appendChild(mark);
    row.appendChild(btn);
  } else if (btn.parentElement !== row) {
    row.appendChild(btn);
  }
  removeExtraHoverHelpButtons(host, btn);
  btn.dataset.articleId = articleId;
  btn.dataset.testid = anchorId;
  btn.setAttribute(
    'aria-label',
    ariaLabel || t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA')
  );
  if (!btn.dataset.ftPanelHoverHelpBound) {
    btn.dataset.ftPanelHoverHelpBound = '1';
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const id = btn.dataset.articleId || articleId;
      onOpenArticle(id);
    });
  }
  return btn;
}