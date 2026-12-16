/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getPracticeMarksPanelUI } from './practiceMarksIdleSurface.js';
import { getCustomRitualsLibraryPanelUI } from './customRitualsLibraryIdleSurface.js';

/** @type {((opts?: { except?: string | null }) => void) | null} */
let closeGrowthOverlayCardsRef = null;
/** @type {HTMLElement | null} */
let mountRootRef = null;
/** @type {((handlers: object) => object) | null} */
let withIdleOverlayOccupancySyncRef = null;

/**
 * @param {{
 *   mountRoot: HTMLElement,
 *   withIdleOverlayOccupancySync: (handlers: object) => object,
 *   closeGrowthOverlayCards: (opts?: { except?: string | null }) => void
 * }} deps
 */
export function registerIdleGrowthPanelMenuUi(deps) {
  mountRootRef = deps.mountRoot;
  withIdleOverlayOccupancySyncRef = deps.withIdleOverlayOccupancySync;
  closeGrowthOverlayCardsRef = deps.closeGrowthOverlayCards;
}

export function onPracticeMarksMenuAction() {
  if (!mountRootRef || !withIdleOverlayOccupancySyncRef) return;
  closeGrowthOverlayCardsRef?.({ except: 'practice-marks' });
  getPracticeMarksPanelUI(mountRootRef, withIdleOverlayOccupancySyncRef).open();
}

export function onMyPracticesMenuAction() {
  if (!mountRootRef || !withIdleOverlayOccupancySyncRef) return;
  closeGrowthOverlayCardsRef?.({ except: 'my-practices' });
  getCustomRitualsLibraryPanelUI(
    mountRootRef,
    withIdleOverlayOccupancySyncRef
  ).open();
}

export function deckPracticeMarksPanelUI() {
  if (!mountRootRef || !withIdleOverlayOccupancySyncRef) {
    return { isOpen: () => false, close: () => {} };
  }
  return getPracticeMarksPanelUI(mountRootRef, withIdleOverlayOccupancySyncRef);
}

export function deckCustomRitualsLibraryPanelUI() {
  if (!mountRootRef || !withIdleOverlayOccupancySyncRef) {
    return { isOpen: () => false, close: () => {} };
  }
  return getCustomRitualsLibraryPanelUI(
    mountRootRef,
    withIdleOverlayOccupancySyncRef
  );
}

/**
 * @param {{
 *   mountRoot: HTMLElement,
 *   withIdleOverlayOccupancySync: (handlers: object) => object,
 *   closeGrowthOverlayCards: (opts?: { except?: string | null }) => void
 * }} deps
 */
export function idleGrowthPanelMenuHandlerMap(deps) {
  registerIdleGrowthPanelMenuUi(deps);
  return {
    onPracticeMarks: onPracticeMarksMenuAction,
    onMyPractices: onMyPracticesMenuAction
  };
}