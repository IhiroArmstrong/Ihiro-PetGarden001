/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';
/** Live kb anchor: `ft-home-v2-skeleton-left-calm` */
export const HOME_V2_CALM_CARD_ELEMENT_ID = 'ft-home-v2-skeleton-left-calm';
/** Onboarding / hint anchor for the practice ring (see `HINT_FOCUS_HUD_STREAK`). */
export const FOCUS_HUD_STREAK_HINT_ID = 'focus-hud-streak';

export const HOME_V2_CALM_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0053';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerHomeV2CalmPanelHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * Corner-mounted hover help on the Calm design card (batch 1 / items 4–5).
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountHomeV2CalmPanelHoverHelp(doc = document) {
  const host = doc.getElementById?.(HOME_V2_CALM_CARD_ELEMENT_ID);
  if (!host || !openHelpCenterArticle) return null;
  return mountFeaturePanelHoverHelp({
    host,
    articleId: HOME_V2_CALM_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    placement: 'corner',
    cornerClearStreak: true,
    testId: 'panel-hover-help-calm-card',
    ariaLabel: t('HELP_CENTER_PANEL_CALM_HELP_ARIA'),
    doc
  });
}