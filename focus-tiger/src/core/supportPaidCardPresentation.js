/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Support modal paid-card visibility and settled (faded) presentation.
 * Lifetime stays on the grid after purchase.
 *
 * T141: the one-time companion add-on is retired (Sanctuary Lifetime includes
 * on-device Local AI), so `showAddon` / `addonSettled` are always false and no
 * add-on card is ever offered. The web Local AI note keeps its previous
 * visibility rule.
 */

/** Reversible kill-switch for Pro / companion add-on new checkout (false = checkout open). */
export const PLAN_A_OPTION1_STOP_NEW_CHECKOUT = false;

/**
 * @param {object} [opts]
 * @param {boolean} [opts.lifetimeActive]
 * @param {boolean} [opts.addonActive]
 * @param {boolean} [opts.proActive]
 * @param {boolean} [opts.membershipActive]
 * @param {boolean} [opts.companionEntitled]
 * @param {boolean} [opts.isDesktopShell]
 * @returns {{
 *   sanctuarySettled: boolean,
 *   membershipSettled: boolean,
 *   showPro: boolean,
 *   showAddon: boolean,
 *   addonSettled: boolean,
 *   showWebLocalAiNote: boolean
 * }}
 */
export function supportPaidCardPresentation({
  lifetimeActive = false,
  addonActive = false,
  proActive = false,
  membershipActive = false,
  companionEntitled = false,
  isDesktopShell = false
} = {}) {
  const sanctuarySettled = lifetimeActive === true;
  const membershipSettled = membershipActive === true;
  let showPro =
    lifetimeActive !== true &&
    proActive !== true &&
    companionEntitled !== true;
  // Legacy add-on visibility, used only to keep the web Local AI note stable.
  let legacyAddonVisible = lifetimeActive === true && proActive !== true;
  if (PLAN_A_OPTION1_STOP_NEW_CHECKOUT) {
    showPro = false;
    legacyAddonVisible =
      lifetimeActive === true && proActive !== true && addonActive === true;
  }
  // T141: retired add-on is never shown or settled as a sellable card.
  const showAddon = false;
  const addonSettled = false;
  const showWebLocalAiNote =
    isDesktopShell !== true &&
    (showPro === true || legacyAddonVisible === true);
  return {
    sanctuarySettled,
    membershipSettled,
    showPro,
    showAddon,
    addonSettled,
    showWebLocalAiNote
  };
}
