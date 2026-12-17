/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

export const PRACTICE_MARKS_PANEL_ELEMENT_ID = 'practice-marks-panel';
export const PRACTICE_MARKS_PANEL_HELP_ARTICLE_ID = 'HELP-BADGE-NOT-COIN';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerPracticeMarksPanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountPracticeMarksPanelHoverHelp(doc = document) {
  const host = doc.getElementById?.(PRACTICE_MARKS_PANEL_ELEMENT_ID);
  const titleEl = doc.getElementById?.('practice-marks-panel-title');
  if (!host || !titleEl || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    titleEl,
    articleId: PRACTICE_MARKS_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    testId: 'panel-hover-help-practice-marks',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}