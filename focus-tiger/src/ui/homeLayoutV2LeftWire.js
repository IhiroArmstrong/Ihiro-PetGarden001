/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  getHomeLayoutV2Phase2IdleStores,
  registerHomeLayoutV2GrowthJourneyDetailUI,
  registerHomeLayoutV2WhereControls
} from '../core/homeLayoutV2Phase2Stores.js';
import {
  mountHomeV2TodayPanelHoverHelp,
  registerHomeV2TodayPanelHelpOpen
} from './homeLayoutV2TodayPanelHelp.js';

/**
 * @param {string} targetId
 * @param {{ getElementById?: Function }} [doc]
 * @returns {boolean}
 */
export function activateHomeLayoutV2WhereControl(targetId, doc = document) {
  const stores = getHomeLayoutV2Phase2IdleStores();
  stores?.whereControls?.beforeActivate?.();
  if (targetId === 'onboarding-hint-help') {
    const run = stores?.whereControls?.onPurposeHelp;
    if (typeof run === 'function') {
      run();
      return true;
    }
  }
  if (targetId === 'onboarding-hint-help-center') {
    const run = stores?.whereControls?.onHelpCenter;
    if (typeof run === 'function') {
      run();
      return true;
    }
  }
  const target = doc?.getElementById?.(targetId);
  if (typeof target?.click !== 'function') return false;
  target.click();
  return true;
}

/**
 * @param {{
 *   growthJourneyDetailUI: import('./GrowthJourneyDetailUI.js').GrowthJourneyDetailUI | null,
 *   helpCenterUI: { close: () => void },
 *   getOnboardingHints: () => {
 *     onHelpCenterClose?: () => void,
 *     openPurposeOnly?: (o?: object) => void
 *   } | null | undefined,
 *   openHelpCenterFromChrome: () => void,
 * }} deps
 */
export function wireHomeLayoutV2LeftColumnIntegrations(deps) {
  registerHomeLayoutV2GrowthJourneyDetailUI(deps.growthJourneyDetailUI);
  registerHomeV2TodayPanelHelpOpen((articleId) => {
    const stores = getHomeLayoutV2Phase2IdleStores();
    deps.getOnboardingHints()?.onHelpCenterClose?.();
    if (typeof window !== 'undefined') {
      window.__onboardingHints?._hidePurposeCard?.();
    }
    stores?.closeGrowthOverlayCards?.({ except: 'help-center' });
    deps.helpCenterUI.openArticle(articleId);
  });
  mountHomeV2TodayPanelHoverHelp();
  registerHomeLayoutV2WhereControls({
    beforeActivate() {
      deps.helpCenterUI.close();
      deps.getOnboardingHints()?.onHelpCenterClose?.();
    },
    onPurposeHelp() {
      const hints = deps.getOnboardingHints();
      hints?.onHelpCenterClose?.();
      hints?.openPurposeOnly?.({ markHelpDone: true, pin: true });
    },
    onHelpCenter() {
      deps.getOnboardingHints()?.onHelpCenterClose?.();
      deps.openHelpCenterFromChrome();
    }
  });
}