/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const CUSTOM_RITUALS_LIBRARY_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0056';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerCustomRitualsLibraryPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {import('./CustomRitualsLibraryPanelUI.js').CustomRitualsLibraryPanelUI | null | undefined} panel
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountCustomRitualsLibraryPanelHoverHelp(panel, doc = document) {
  const host =
    panel?.root ?? doc.getElementById?.('custom-rituals-library-panel');
  if (!host || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleSelector: '.custom-rituals-library-panel__title',
    articleId: CUSTOM_RITUALS_LIBRARY_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    placement: 'title',
    testId: 'panel-hover-help-custom-rituals-library-panel',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}