/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { isEntitled } from '../entitlement/entitlementGate.js';

/** B-track ongoing key · Sanctuary Lifetime ∪ Yin Membership. */
export const CUSTOM_RITUAL_ACCESS_KEY = 'ritual.custom.access';

/**
 * @param {{ storage?: Storage | null, now?: () => Date }} [opts]
 * @returns {boolean}
 */
export function hasCustomRitualAccess(opts = {}) {
  return isEntitled(CUSTOM_RITUAL_ACCESS_KEY, opts);
}
