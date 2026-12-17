/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0027';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerQuietTogetherPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {import('./QuietTogetherPanelUI.js').QuietTogetherPanelUI | null | undefined} panel
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountQuietTogetherPanelHoverHelp(panel, doc = document) {
  const host = panel?.root;
  const titleEl = panel?.titleEl;
  if (!host || !titleEl || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleEl,
    articleId: QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    testId: 'panel-hover-help-quiet-together-panel',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}