/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { createSpriteOpeningMediaAdapter } from '../core/coldStartOpeningStageConfig.js';
import { ColdStartOpeningStageUI } from './ColdStartOpeningStageUI.js';

/**
 * @param {HTMLElement} mountRoot
 * @param {object} deps
 * @returns {ColdStartOpeningStageUI}
 */
export function bootstrapColdStartOpeningStageUI(mountRoot, deps) {
  const mediaAdapter =
    deps.mediaAdapter ??
    createSpriteOpeningMediaAdapter(deps.emotionController ?? null);
  return new ColdStartOpeningStageUI(
    mountRoot,
    deps.withIdleOverlayOccupancySync({
      mediaAdapter,
      onOpen: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      },
      onClose: () => {
        deps.ensureIdleBaselineAfterWelcome?.();
        deps.syncInAppReminderBanner?.();
      }
    })
  );
}
