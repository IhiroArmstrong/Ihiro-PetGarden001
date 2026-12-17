/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0054';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerCoPracticeContractPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {import('./CoPracticeContractPanelUI.js').CoPracticeContractPanelUI | null | undefined} panel
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountCoPracticeContractPanelHoverHelp(panel, doc = document) {
  const host = panel?.root ?? doc.getElementById?.('co-practice-contract-panel');
  if (!host || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    articleId: CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    placement: 'corner',
    testId: 'panel-hover-help-co-practice-contract-panel',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}