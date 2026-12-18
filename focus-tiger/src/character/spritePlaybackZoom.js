/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Linear per-frame zoom for oneshot ritual sequences (camera push-in).
 * Frame index is 0-based; first frame → `from`, last frame → `to`.
 *
 * @param {number} frameIndex
 * @param {number} frameCount
 * @param {number} [from=1]
 * @param {number} [to=1]
 * @returns {number}
 */
export function playbackZoomAtIndex(
  frameIndex,
  frameCount,
  from = 1,
  to = 1
) {
  const start = Number(from);
  const end = Number(to);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  const rawCount = Number(frameCount);
  const n = Number.isFinite(rawCount) ? Math.max(1, Math.floor(rawCount)) : 1;
  const rawIndex = Number(frameIndex);
  const i = Number.isFinite(rawIndex)
    ? Math.min(Math.max(0, Math.floor(rawIndex)), n - 1)
    : 0;
  if (n <= 1) return start;
  const t = i / (n - 1);
  return start + (end - start) * t;
}

/**
 * 1056×864 素材在 16:9 视口上 `object-fit: contain` 时先铺满高度、左右留白；
 * 再缩放到刚好顶满宽度： (16/9) / (1056/864) = 16/11 ≈ 1.4545。
 */
export const MEDITATION_STAR_REWARD_WIDTH_FILL_ZOOM = 16 / 11;
