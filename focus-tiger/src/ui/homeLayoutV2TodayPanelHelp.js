/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

/** Matches `HOME_V2_SKELETON_LEFT_TODAY_ID` in homeLayoutV2DesignFreezeSkeleton.js */
export const HOME_V2_TODAY_CARD_ELEMENT_ID = 'ft-home-v2-skeleton-left-today';

/** Help Center article for the home v2 left Today card metrics. */
export const HOME_V2_TODAY_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0052';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerHomeV2TodayPanelHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * Idempotent mount for the Today design card (batch 1 / item 1).
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountHomeV2TodayPanelHoverHelp(doc = document) {
  const host = doc.getElementById?.(HOME_V2_TODAY_CARD_ELEMENT_ID);
  if (!host || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    articleId: HOME_V2_TODAY_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    testId: 'panel-hover-help-home-v2-today',
    ariaLabel: t('HELP_CENTER_PANEL_TODAY_HELP_ARIA'),
    doc
  });
}