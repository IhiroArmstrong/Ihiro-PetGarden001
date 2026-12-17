/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const YIN_COIN_PANEL_ELEMENT_ID = 'yin-coin-panel';
export const YIN_COIN_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0018';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerYinCoinPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountYinCoinPanelHoverHelp(doc = document) {
  const host = doc.getElementById?.(YIN_COIN_PANEL_ELEMENT_ID);
  const titleEl = doc.getElementById?.('yin-coin-panel-title');
  if (!host || !titleEl || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleEl,
    articleId: YIN_COIN_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    testId: 'panel-hover-help-yin-collections',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}
