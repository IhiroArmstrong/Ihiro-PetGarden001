/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure geometry and blur anti-flicker helpers for the macOS Menu Bar Popover.
 * No Electron import so all multi-display / notch / timing edge cases stay unit-testable.
 */

export const DEFAULT_POPOVER_WIDTH = 324;
export const DEFAULT_POPOVER_HEIGHT = 408;
export const DEFAULT_POPOVER_MARGIN = 8;
export const DEFAULT_BLUR_SUPPRESS_MS = 150;

/**
 * Compute popover window bounds anchored to the tray icon and clamped inside
 * the matching display's workArea (handles macOS notch, menu bar height,
 * negative coordinates on secondary displays, and bottom taskbars).
 *
 * @param {{
 *   trayBounds?: { x?: number, y?: number, width?: number, height?: number } | null,
 *   workArea: { x: number, y: number, width: number, height: number },
 *   popoverSize?: { width?: number, height?: number },
 *   margin?: number
 * }} input
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function computePopoverBounds(input) {
  const workArea = input?.workArea ?? { x: 0, y: 25, width: 1440, height: 875 };
  const margin = Number.isFinite(input?.margin) ? Math.max(0, input.margin) : DEFAULT_POPOVER_MARGIN;
  const rawW = Number.isFinite(input?.popoverSize?.width) ? input.popoverSize.width : DEFAULT_POPOVER_WIDTH;
  const rawH = Number.isFinite(input?.popoverSize?.height) ? input.popoverSize.height : DEFAULT_POPOVER_HEIGHT;

  const maxW = Math.max(180, workArea.width - margin * 2);
  const maxH = Math.max(200, workArea.height - margin * 2);
  const width = Math.round(Math.min(rawW, maxW));
  const height = Math.round(Math.min(rawH, maxH));

  const tb = input?.trayBounds;
  const hasTrayBounds =
    tb &&
    Number.isFinite(tb.x) &&
    Number.isFinite(tb.y) &&
    Number.isFinite(tb.width) &&
    Number.isFinite(tb.height) &&
    (tb.width > 0 || tb.height > 0 || tb.x !== 0 || tb.y !== 0);

  const minX = workArea.x + margin;
  const maxX = Math.max(minX, workArea.x + workArea.width - width - margin);
  const minY = workArea.y + margin;
  const maxY = Math.max(minY, workArea.y + workArea.height - height - margin);

  if (!hasTrayBounds) {
    return {
      x: Math.round(maxX),
      y: Math.round(minY),
      width,
      height
    };
  }

  const trayCenterX = tb.x + tb.width / 2;
  const idealX = trayCenterX - width / 2;
  const clampedX = Math.min(maxX, Math.max(minX, idealX));

  const workMidY = workArea.y + workArea.height / 2;
  const isTopBar = tb.y + tb.height / 2 <= workMidY;
  const idealY = isTopBar
    ? Math.max(minY, tb.y + tb.height + margin)
    : tb.y - height - margin;
  const clampedY = Math.min(maxY, Math.max(minY, idealY));

  return {
    x: Math.round(clampedX),
    y: Math.round(clampedY),
    width,
    height
  };
}

/**
 * Prevent tray-click flicker when clicking the menu bar icon while the popover
 * is open: macOS fires window blur right before tray click. Suppressing
 * immediate reopen within ~150ms keeps a single click cleanly toggling closed.
 *
 * @param {{ suppressMs?: number, now?: () => number }} [opts]
 */
export function createBlurGuard(opts = {}) {
  const suppressMs = Number.isFinite(opts.suppressMs)
    ? Math.max(0, opts.suppressMs)
    : DEFAULT_BLUR_SUPPRESS_MS;
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  let lastBlurHideAt = -Infinity;

  return {
    markBlurHidden() {
      lastBlurHideAt = now();
    },
    shouldSuppressToggleOpen() {
      const elapsed = now() - lastBlurHideAt;
      if (elapsed >= 0 && elapsed < suppressMs) {
        lastBlurHideAt = -Infinity;
        return true;
      }
      return false;
    },
    reset() {
      lastBlurHideAt = -Infinity;
    }
  };
}
