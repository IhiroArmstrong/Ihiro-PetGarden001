/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 375 narrow: the practice-week (Focus HUD streak) explanation bubble is up to
 * 300px wide while its anchor sits at the right edge of the Calm card. Neither
 * the "left" nor the flipped "right" placement fits, so the bubble is clamped
 * back to x≈63 and lands on top of the landscape suggestion card
 * (`#ft-landscape-suggest`, top≈64). This helper moves only that bubble below
 * the landscape card when the two rectangles overlap.
 *
 * Pure geometry; returns `null` when no move is needed.
 *
 * @param {{
 *   hintId: string,
 *   left: number,
 *   top: number,
 *   width: number,
 *   height: number,
 *   landscape: { left: number, top: number, right: number, bottom: number, width: number, height: number } | null,
 *   viewportHeight: number,
 *   gap?: number
 * }} input
 * @returns {{ top: number, tip: 'top' } | null}
 */
export function avoidLandscapeSuggestForStreakHint({
  hintId,
  left,
  top,
  width,
  height,
  landscape,
  viewportHeight,
  gap = 10
}) {
  if (hintId !== 'focus-hud-streak') return null;
  if (!landscape || !(landscape.width > 0) || !(landscape.height > 0)) return null;
  if (!(width > 0) || !(height > 0)) return null;
  const overlaps =
    left < landscape.right &&
    left + width > landscape.left &&
    top < landscape.bottom &&
    top + height > landscape.top;
  if (!overlaps) return null;
  const nextTop = landscape.bottom + gap;
  // Not enough room below the card → leave the original placement alone.
  if (nextTop + height > viewportHeight - 12) return null;
  return { top: nextTop, tip: 'top' };
}
