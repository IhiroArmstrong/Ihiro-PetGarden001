/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

let userHeldScrollTop = 0;

/**
 * @param {unknown} scrollTop
 * @returns {number}
 */
export function rememberWhereCardScrollTop(scrollTop) {
  return Math.max(0, Number(scrollTop) || 0);
}

/**
 * User wheel/trackpad: 0 is a real position (intro must stay visible).
 * @param {unknown} scrollTop
 * @returns {number}
 */
export function noteWhereCardUserScroll(scrollTop) {
  userHeldScrollTop = rememberWhereCardScrollTop(scrollTop);
  return userHeldScrollTop;
}

/**
 * Capture before a DOM refresh. Layout often reports 0 while the user is
 * still away from the top — do not let that clobber a real offset.
 * @param {{ scrollTop?: number } | null | undefined} host
 * @returns {number}
 */
export function captureWhereCardScrollPreservingUserHold(host) {
  const top = rememberWhereCardScrollTop(host?.scrollTop);
  if (top > 0) userHeldScrollTop = top;
  return userHeldScrollTop;
}

/** @returns {number} */
export function heldWhereCardScrollTop() {
  return userHeldScrollTop;
}

/**
 * @param {{ scrollTop: number } | null | undefined} host
 * @param {unknown} [held]
 */
export function applyWhereCardScrollTop(host, held = userHeldScrollTop) {
  if (!host) return;
  host.scrollTop = rememberWhereCardScrollTop(held);
}

export function resetWhereCardScrollHoldForTests() {
  userHeldScrollTop = 0;
}
