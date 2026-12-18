/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 375 narrow: the idle "Try touching or tapping Yin's head" bubble is painted
 * at a fixed ~30% viewport band. On home layout v2 phone that band sits under
 * the landscape suggestion card and the TODAY card, so the bubble is clipped
 * and unreadable. Pure geometry: when the hint rectangle overlaps any of those
 * chrome obstacles, drop it just below the lowest overlapping bottom.
 *
 * Returns `null` when no move is needed.
 *
 * @param {{
 *   left: number,
 *   top: number,
 *   width: number,
 *   height: number,
 *   obstacles: Array<{ left: number, top: number, right: number, bottom: number, width: number, height: number } | null | undefined>,
 *   viewportWidth: number,
 *   viewportHeight: number,
 *   gap?: number,
 *   edge?: number
 * }} input
 * @returns {{ top: number, left: number } | null}
 */
export function avoidHomeChromeForIdleYinTapHint({
  left,
  top,
  width,
  height,
  obstacles = [],
  viewportWidth,
  viewportHeight,
  gap = 10,
  edge = 12
} = {}) {
  if (!(width > 0) || !(height > 0)) return null;
  if (!(viewportWidth > 0) || !(viewportHeight > 0)) return null;

  let lowestBottom = null;
  for (const raw of obstacles) {
    if (!raw || !(raw.width > 0) || !(raw.height > 0)) continue;
    const overlaps =
      left < raw.right &&
      left + width > raw.left &&
      top < raw.bottom &&
      top + height > raw.top;
    if (!overlaps) continue;
    if (lowestBottom == null || raw.bottom > lowestBottom) {
      lowestBottom = raw.bottom;
    }
  }
  if (lowestBottom == null) return null;

  let nextTop = lowestBottom + gap;
  const maxTop = viewportHeight - height - edge;
  if (nextTop > maxTop) {
    // Prefer keeping the whole bubble on-screen over clearing the obstacle.
    nextTop = Math.max(edge, maxTop);
  }
  // Still fully covering the same band we started in and no room → leave alone.
  if (nextTop <= top) return null;

  let nextLeft = left;
  const maxLeft = viewportWidth - width - edge;
  if (nextLeft < edge) nextLeft = edge;
  if (nextLeft > maxLeft) nextLeft = Math.max(edge, maxLeft);

  return { top: nextTop, left: nextLeft };
}
