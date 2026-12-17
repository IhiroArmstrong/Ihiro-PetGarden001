/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * A3 · SSOT for `main.js` `closeGrowthOverlayCards` deck membership.
 * UI instances stay in `main.js`; ids and menu mapping live here.
 *
 * @see docs/root-cause-audit-2026-10-12.md §5
 */

/** @type {readonly string[]} */
export const GLASS_GROWTH_OVERLAY_CARD_IDS = Object.freeze([
  'support',
  'quote',
  'contemplative-inquiry',
  'mustard-seed',
  'practice-imprint',
  'co-practice-gift-art',
  'wallpapers',
  'art-collection',
  'sanctuary',
  'membership',
  'tip',
  'newsletter',
  'confide',
  'daily-noticing',
  'cinema',
  'ground-exercise',
  'guided-meditation',
  'moments',
  'why-samatia-deck',
  'cold-start-goal',
  'journey',
  'help-center',
  'growth-journey',
  'presence',
  'practice-marks',
  'my-practices',
  'yin-memory',
  'yin-coin',
  'local-backup',
  'co-practice-contract',
  'email-journey-restore',
  'practice-study',
  'quiet-together',
  'focus-circle',
  'in-app-notifications'
]);

/**
 * Idle menu proxies whose open-panel result is closed via `closeGrowthOverlayCards`.
 * @type {Readonly<Record<string, string>>}
 */
export const MENU_PROXY_TO_GROWTH_OVERLAY_CARD_ID = Object.freeze({
  'daily-quote': 'quote',
  'contemplative-inquiry': 'contemplative-inquiry',
  'mustard-seed-seal': 'mustard-seed',
  wallpapers: 'wallpapers',
  'art-collection': 'art-collection',
  sanctuary: 'sanctuary',
  membership: 'membership',
  'tip-jar': 'tip',
  newsletter: 'newsletter',
  confide: 'confide',
  'daily-noticing': 'daily-noticing',
  'zen-cinema': 'cinema',
  'ground-exercise': 'ground-exercise',
  'guided-meditation': 'guided-meditation',
  'five-moments': 'moments',
  'today-direction': 'cold-start-goal',
  'journey-log': 'journey',
  'presence-signals': 'presence',
  'practice-marks': 'practice-marks',
  'my-practices': 'my-practices',
  'yin-coin': 'yin-coin',
  'help-center': 'help-center',
  'local-backup': 'local-backup',
  'co-practice-contract': 'co-practice-contract',
  notifications: 'in-app-notifications',
  account: 'email-journey-restore',
  'practice-study': 'practice-study',
  'quiet-together': 'quiet-together',
  'focus-circle': 'focus-circle'
});

/**
 * @param {readonly string[]} ids
 * @returns {void}
 */
export function assertGlassGrowthOverlayCardOrder(ids) {
  const got = [...ids];
  const want = [...GLASS_GROWTH_OVERLAY_CARD_IDS];
  if (got.length !== want.length || got.some((id, i) => id !== want[i])) {
    throw new Error(
      `glass growth overlay deck drift: expected [${want.join(', ')}], got [${got.join(', ')}]`
    );
  }
}
