/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer gates for desktop on-device companion L1.
 * Must not import llama/hold modules from `focus-tiger/desktop`.
 * Only `window.desktopShell.companion` from preload.
 */

import { getDesktopShellBridge } from './desktopShell.js';

/** Match `RESPONSIVE_LAYOUT` wide shell / `WideIdleMoreMenu` WIDE_MQ. */
export const DESKTOP_COMPANION_WIDE_MIN_PX = 480;

/**
 * @param {object} [globalObj]
 * @returns {null | object}
 */
export function getDesktopCompanionBridge(globalObj = globalThis) {
  try {
    const shell = getDesktopShellBridge(globalObj);
    const companion = shell && shell.companion;
    return companion && typeof companion === 'object' ? companion : null;
  } catch {
    return null;
  }
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function hasDesktopCompanionBridge(globalObj = globalThis) {
  return getDesktopCompanionBridge(globalObj) != null;
}

/**
 * @param {number} widthPx
 * @returns {boolean}
 */
export function isDesktopCompanionViewportAllowed(widthPx) {
  const n = Number(widthPx);
  return Number.isFinite(n) && n >= DESKTOP_COMPANION_WIDE_MIN_PX;
}

/**
 * Register Confide extras (progress layer; L2 generate uses the same bridge).
 * @param {{ hasBridge?: boolean, widthPx?: number }} [opts]
 * @returns {boolean}
 */
export function canRegisterDesktopCompanionGeneration({
  hasBridge = false,
  widthPx = 0
} = {}) {
  return Boolean(hasBridge) && isDesktopCompanionViewportAllowed(widthPx);
}

/**
 * Wide → narrow: close the generate layer; do not stuff it into the drawer.
 * @param {{ generateLayerOpen?: boolean, widthPx?: number }} [opts]
 * @returns {boolean}
 */
export function shouldCloseDesktopCompanionGenerateLayer({
  generateLayerOpen = false,
  widthPx = 0
} = {}) {
  return Boolean(generateLayerOpen) && !isDesktopCompanionViewportAllowed(widthPx);
}

/**
 * @param {{ phase?: string, focusing?: boolean } | null | undefined} status
 * @param {{ sending?: boolean }} [opts]
 * @returns {string}
 */
export function desktopCompanionStatusCopyKey(status, { sending = false } = {}) {
  if (sending) return 'CONFIDE_DESKTOP_STATUS_GENERATING';
  if (status?.focusing) return 'CONFIDE_DESKTOP_STATUS_UNLOADED_FOCUSING';
  switch (status?.phase) {
    case 'downloading':
      return 'CONFIDE_DESKTOP_STATUS_DOWNLOADING';
    case 'loading':
      return 'CONFIDE_DESKTOP_STATUS_LOADING';
    case 'ready':
      return 'CONFIDE_DESKTOP_STATUS_READY';
    case 'unloading':
      return 'CONFIDE_DESKTOP_STATUS_UNLOADING';
    case 'error':
      return 'CONFIDE_DESKTOP_STATUS_ERROR';
    default:
      return 'CONFIDE_DESKTOP_STATUS_PREPARING';
  }
}

/** Obscure display names for Confide status strip (never show raw GGUF ids). */
const DESKTOP_COMPANION_MODEL_DISPLAY = Object.freeze({
  'Gemma-4-E4B-it-UD-Q4_K_XL': 'Model4E4',
  'Gemma-4-E4B-it-Q4_K_M': 'Model4E4',
  'Qwen3-1.7B-Q4_K_M': 'Model317'
});

/**
 * Visible model label for Confide's desktop status strip (not a separate HUD).
 * @param {{ modelId?: string } | null | undefined} status
 * @returns {string}
 */
export function desktopCompanionModelLabel(status) {
  const id = typeof status?.modelId === 'string' ? status.modelId.trim() : '';
  if (!id) return '';
  return Object.hasOwn(DESKTOP_COMPANION_MODEL_DISPLAY, id)
    ? DESKTOP_COMPANION_MODEL_DISPLAY[id]
    : '';
}

/**
 * @param {{ received?: number | null, total?: number | null } | null | undefined} status
 * @returns {number | null}
 */
export function desktopCompanionDownloadPercent(status) {
  const received = Number(status?.received);
  const total = Number(status?.total);
  if (!Number.isFinite(received) || !Number.isFinite(total) || total <= 0) {
    return null;
  }
  return Math.max(0, Math.min(100, Math.round((received / total) * 100)));
}
