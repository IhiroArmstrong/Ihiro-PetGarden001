/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { resolveWhySamatiaP1SitMinutes } from './whySamatiaDeckActions.js';
import { resolveColdStartGoalAction } from './coldStartGoalGate.js';

/**
 * @param {string} ctaId
 * @param {{
 *   beginDirectSit: (mode: 'stay' | 'acrossTools', minutes: number) => void,
 *   beginMicroRitualMinutes: (minutes: number) => void,
 *   openContemplativeInquiry: () => void,
 *   openConfide: () => void,
 * }} deps
 * @returns {boolean}
 */
export function dispatchWhySamatiaDeckLiveCta(ctaId, deps) {
  switch (ctaId) {
    case 'p1-direct-sit':
      deps.beginDirectSit('stay', resolveWhySamatiaP1SitMinutes());
      return true;
    case 'p2-breath':
      deps.beginMicroRitualMinutes(1);
      return true;
    case 'p3-inquiry':
      deps.openContemplativeInquiry();
      return true;
    case 'p4-confide':
      deps.openConfide();
      return true;
    default:
      return false;
  }
}

/**
 * @param {string} choice
 * @returns {boolean}
 */
export function isColdStartBrowseChoice(choice) {
  const action = resolveColdStartGoalAction(choice);
  return action?.type === 'browse';
}