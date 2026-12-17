/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { CustomRitualsLibraryPanelWithPlayback } from './customRitualsLibraryPlaybackEntry.js';
import { CustomRitualPlaybackHud } from '../core/customRitual/customRitualPlaybackHud.js';
import { createCustomRitualPlaybackController } from '../core/customRitual/customRitualPlaybackController.js';

/** @type {CustomRitualsLibraryPanelUI | null} */
let customRitualsLibraryPanelUI = null;
/** @type {ReturnType<typeof createCustomRitualPlaybackController> | null} */
let customRitualPlaybackController = null;

/**
 * @param {HTMLElement} mountRoot
 * @param {(handlers: object) => object} withIdleOverlayOccupancySync
 * @returns {CustomRitualsLibraryPanelUI}
 */
export function getCustomRitualsLibraryPanelUI(
  mountRoot,
  withIdleOverlayOccupancySync
) {
  if (!customRitualsLibraryPanelUI) {
    const overlay =
      (typeof document !== 'undefined' &&
        document.getElementById('ui-overlay')) ||
      mountRoot;
    const hud = new CustomRitualPlaybackHud(overlay, {
      onLeave: () => customRitualPlaybackController?.leave(),
      onContinuePrompt: () => customRitualPlaybackController?.continuePrompt()
    });
    customRitualPlaybackController = createCustomRitualPlaybackController({
      hud,
      onFinished: () => {
        customRitualsLibraryPanelUI?.open();
      }
    });
    customRitualsLibraryPanelUI = new CustomRitualsLibraryPanelWithPlayback(
      mountRoot,
      withIdleOverlayOccupancySync({
        onStartPractice: (ritual, opts) => {
          const result = customRitualPlaybackController.start(ritual, opts);
          if (result.ok) {
            customRitualsLibraryPanelUI.close();
          }
          return result;
        }
      })
    );
    if (typeof window !== 'undefined') {
      window.__customRitualsLibraryPanel = customRitualsLibraryPanelUI;
      window.__customRitualPlayback = customRitualPlaybackController;
    }
  }
  return customRitualsLibraryPanelUI;
}