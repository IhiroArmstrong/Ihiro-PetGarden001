/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { dispatchWhySamatiaDeckLiveCta } from '../core/whySamatiaDeckColdStartHandlers.js';
import { handleColdStartGoalOrientationSecondary } from './coldStartGoalOrientationWiring.js';
import { WhySamatiaDeckUI } from './WhySamatiaDeckUI.js';
export { bootstrapColdStartOpeningStageUI } from './coldStartOpeningStageBootstrap.js';

/**
 * @param {HTMLElement} mountRoot
 * @param {object} deps
 * @returns {WhySamatiaDeckUI}
 */
export function bootstrapWhySamatiaDeckUI(mountRoot, deps) {
  return new WhySamatiaDeckUI(
    mountRoot,
    deps.withIdleOverlayOccupancySync({
      isElectron: deps.isElectron,
      isConfideCtaEnabled: () => deps.canOpenConfideNow(),
      onLiveCta: (ctaId) => {
        deps.closeGrowthOverlayCards();
        dispatchWhySamatiaDeckLiveCta(ctaId, {
          beginDirectSit: deps.beginDirectSit,
          beginMicroRitualMinutes: deps.beginMicroRitualMinutes,
          openContemplativeInquiry: () => {
            deps.closeGrowthOverlayCards({ except: 'contemplative-inquiry' });
            deps.contemplativeInquiryUI?.open();
          },
          openConfide: () => {
            deps.closeGrowthOverlayCards({ except: 'confide' });
            if (!deps.canOpenConfideNow()) {
              deps.confideToYinUI.open({ blockedVariant: 'entitlement' });
              return;
            }
            deps.confideToYinUI.open();
          }
        });
      },
      onGoalChoice: (choice) => deps.handleColdStartGoalSelect(choice),
      onSecondarySelect: (itemId, direction) =>
        typeof deps.handleColdStartGoalSecondarySelect === 'function'
          ? deps.handleColdStartGoalSecondarySelect(itemId, direction)
          : handleColdStartGoalOrientationSecondary(itemId, direction),
      onBrowse: () => deps.playBrowseLookAround(),
      onOpen: () => {
        deps.ensureIdleBaselineAfterWelcome();
        deps.syncInAppReminderBanner();
      },
      onClose: () => {
        if (typeof deps.scheduleFirstCardOffers === 'function') {
          deps.scheduleFirstCardOffers();
        }
      }
    })
  );
}
