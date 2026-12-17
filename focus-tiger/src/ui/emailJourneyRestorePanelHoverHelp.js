/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0055';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerEmailJourneyRestorePanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {{ root?: HTMLElement } | null | undefined} panel
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountEmailJourneyRestorePanelHoverHelp(panel, doc = document) {
  const host =
    panel?.root ?? doc.getElementById?.('email-journey-restore-panel');
  if (!host || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleSelector: '.email-journey-restore-panel__title',
    articleId: EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    placement: 'title',
    testId: 'panel-hover-help-email-journey-restore-panel',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}