/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { PracticeMarksPanelUI } from './PracticeMarksPanelUI.js';

/** @type {PracticeMarksPanelUI | null} */
let practiceMarksPanelUI = null;

/**
 * @param {HTMLElement} mountRoot
 * @param {(handlers: object) => object} withIdleOverlayOccupancySync
 * @returns {PracticeMarksPanelUI}
 */
export function getPracticeMarksPanelUI(mountRoot, withIdleOverlayOccupancySync) {
  if (!practiceMarksPanelUI) {
    practiceMarksPanelUI = new PracticeMarksPanelUI(
      mountRoot,
      withIdleOverlayOccupancySync({})
    );
    if (typeof window !== 'undefined') {
      window.__practiceMarksPanel = practiceMarksPanelUI;
    }
  }
  return practiceMarksPanelUI;
}