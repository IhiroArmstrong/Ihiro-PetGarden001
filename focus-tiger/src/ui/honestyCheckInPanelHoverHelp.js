/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0020';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerHonestyCheckInPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {import('./HonestyCheckInUI.js').HonestyCheckInUI | null | undefined} ui
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountHonestyCheckInPanelHoverHelp(ui, doc = document) {
  if (ui?.phase !== 'duration') return null;
  const host = ui?.root ?? doc.getElementById?.('honesty-check-in');
  const titleEl = host?.querySelector?.('.honesty-check-in__title');
  if (!host || !titleEl || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleEl,
    articleId: HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    placement: 'title',
    testId: 'panel-hover-help-honesty-check-in',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}