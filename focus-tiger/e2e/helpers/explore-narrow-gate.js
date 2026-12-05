/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 12/8 Mac ship: narrow explore (harness + menu reachability) off unless explicit.
 * Same env as `scripts/nightly-explore-harness.js`.
 */
export function shouldIncludeNarrowExplore() {
  return (
    process.env.FT_EXPLORE_INCLUDE_NARROW === '1' ||
    process.env.FT_EXPLORE_NARROW_ONLY === '1'
  );
}