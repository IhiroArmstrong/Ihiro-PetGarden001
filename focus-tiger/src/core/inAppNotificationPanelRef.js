/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** @type {object | null} */
let inAppNotificationCenterPanelRef = null;

/** @param {object | null} panel */
export function setInAppNotificationCenterPanelRef(panel) {
  inAppNotificationCenterPanelRef = panel;
}

export function getInAppNotificationCenterPanelRef() {
  return inAppNotificationCenterPanelRef;
}
