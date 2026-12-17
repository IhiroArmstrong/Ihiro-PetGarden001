/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { mountFeaturePanelHoverHelp } from './featurePanelHoverHelp.js';
import { t } from '../locales/i18n.js';

import {
  COMPANION_MODE_PANEL_TITLE_ID,
  SESSION_START_DOCK_ID
} from './companionModePanelHelpIds.js';

export { COMPANION_MODE_PANEL_TITLE_ID, SESSION_START_DOCK_ID };
export const COMPANION_MODE_PANEL_HELP_ARTICLE_ID = 'KB-FUNC-0008';

/** @type {((articleId: string) => void) | null} */
let openHelpCenterArticle = null;

/**
 * @param {(articleId: string) => void} handler
 */
export function registerCompanionModePanelHoverHelpOpen(handler) {
  openHelpCenterArticle = typeof handler === 'function' ? handler : null;
}

/**
 * @param {import('./CompanionModePicker.js').CompanionModePicker | null | undefined} picker
 * @param {Document} [doc]
 * @returns {HTMLButtonElement | null}
 */
export function mountCompanionModePanelHoverHelp(picker, doc = document) {
  const panel = picker?.panel;
  if (!panel || !openHelpCenterArticle) return null;
  const titleEl = doc.getElementById?.(COMPANION_MODE_PANEL_TITLE_ID);
  if (!titleEl) return null;
  return mountFeaturePanelHoverHelp({
    host: panel,
    titleEl,
    articleId: COMPANION_MODE_PANEL_HELP_ARTICLE_ID,
    onOpenArticle: openHelpCenterArticle,
    testId: 'panel-hover-help-companion-mode',
    ariaLabel: t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'),
    doc
  });
}