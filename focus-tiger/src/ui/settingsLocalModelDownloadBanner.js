/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Settings host for the standalone LocalModelDownloadStatusBanner.
 *
 * Mounts the 4.22 GB local Gemma download status banner inside the Privacy
 * sheet (the settings surface that explains on-device AI inference), right
 * under section "1. How AI inference handles your input".
 *
 * Read-only against the desktop bridge: mounting only calls
 * `getDownloadStatus` / `onDownloadStatus`, so opening Settings never starts
 * the download. Start / pause / resume / retry reach the bridge only from an
 * explicit click on the banner button. Unlike Confide (#2603), Settings shows
 * every state, including `idle` (with its explicit Start button) and `ready`,
 * so a Mac user can see and manage the model from one place.
 *
 * No desktop bridge (web) or a bridge without the download API: nothing is
 * mounted and the slot stays hidden.
 */

import { createLocalModelDownloadStatusBanner } from './LocalModelDownloadStatusBanner.js';
import { getDesktopCompanionBridge } from '../core/desktopCompanionGate.js';

export const SETTINGS_LOCAL_MODEL_BANNER_SLOT_TESTID =
  'settings-local-model-download-banner-slot';

const SLOT_STYLE_ID = 'settings-local-model-download-banner-slot-styles-v1';
const SLOT_CSS = `
.settings-local-model-download-banner-slot {
  margin: 4px 0 14px;
}
.settings-local-model-download-banner-slot[hidden] {
  display: none !important;
  margin: 0;
}
`;

function ensureSlotStyles(doc) {
  if (!doc || !doc.head || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(SLOT_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = SLOT_STYLE_ID;
  style.textContent = SLOT_CSS;
  doc.head.appendChild(style);
}

/**
 * @param {unknown} bridge
 * @returns {boolean}
 */
export function settingsLocalModelBridgeCanRead(bridge) {
  if (!bridge || typeof bridge !== 'object') return false;
  const b = /** @type {Record<string, unknown>} */ (bridge);
  return (
    typeof b.getDownloadStatus === 'function' ||
    typeof b.onDownloadStatus === 'function'
  );
}

function clearChildren(slot) {
  if (!slot) return;
  if (typeof slot.replaceChildren === 'function') {
    slot.replaceChildren();
  } else if (Array.isArray(slot.children)) {
    for (const c of slot.children) if (c && typeof c === 'object') c.parentNode = null;
    slot.children = [];
  }
}

/**
 * Create the host bound to one Privacy sheet body.
 *
 * @param {{
 *   body: HTMLElement | null,
 *   doc?: Document,
 *   getBridge?: () => unknown,
 *   getLocale?: () => string
 * }} opts
 */
export function createSettingsLocalModelDownloadBannerHost(opts) {
  const body = opts?.body || null;
  const doc =
    opts?.doc ||
    (body && body.ownerDocument) ||
    (typeof document !== 'undefined' ? document : null);
  const getBridge =
    typeof opts?.getBridge === 'function'
      ? opts.getBridge
      : () => getDesktopCompanionBridge();
  const getLocale = typeof opts?.getLocale === 'function' ? opts.getLocale : () => 'en';

  /** @type {HTMLElement | null} */
  let slot = null;
  /** @type {ReturnType<typeof createLocalModelDownloadStatusBanner> | null} */
  let banner = null;
  let disposed = false;

  function ensureSlot() {
    if (slot || !body || !doc) return slot;
    ensureSlotStyles(doc);
    slot = doc.createElement('div');
    slot.className = 'settings-local-model-download-banner-slot';
    slot.dataset.testid = SETTINGS_LOCAL_MODEL_BANNER_SLOT_TESTID;
    slot.hidden = true;
    // Place right after the on-device AI inference paragraph (heading id "ai").
    const aiHeading =
      typeof body.querySelector === 'function' ? body.querySelector('#ai') : null;
    const anchor = aiHeading ? aiHeading.nextSibling || aiHeading : null;
    if (anchor && anchor.parentNode === body && typeof body.insertBefore === 'function') {
      body.insertBefore(slot, anchor.nextSibling || null);
    } else {
      body.appendChild(slot);
    }
    return slot;
  }

  /** Mount (idempotent). Never starts a download. */
  function open() {
    if (disposed || banner) return banner;
    let bridge = null;
    try {
      bridge = getBridge();
    } catch {
      bridge = null;
    }
    if (!settingsLocalModelBridgeCanRead(bridge)) return null;
    const target = ensureSlot();
    if (!target) return null;
    const b = /** @type {Record<string, Function | undefined>} */ (bridge);
    const readOnlyBridge = {
      getDownloadStatus:
        typeof b.getDownloadStatus === 'function'
          ? () => b.getDownloadStatus()
          : undefined,
      onDownloadStatus:
        typeof b.onDownloadStatus === 'function'
          ? (cb) => b.onDownloadStatus(cb)
          : undefined,
      pauseDownload:
        typeof b.pauseDownload === 'function' ? () => b.pauseDownload() : undefined,
      resumeDownload:
        typeof b.resumeDownload === 'function' ? () => b.resumeDownload() : undefined,
      // Start / retry only run from an explicit banner button click.
      startDownload:
        typeof b.startDownload === 'function' ? () => b.startDownload() : undefined
    };
    try {
      banner = createLocalModelDownloadStatusBanner({
        doc,
        container: target,
        locale: getLocale(),
        bridge: readOnlyBridge
      });
      target.hidden = false;
    } catch {
      banner = null;
      target.hidden = true;
      clearChildren(target);
    }
    return banner;
  }

  /** Destroy the banner (unsubscribes) and hide the slot. Safe to call twice. */
  function close() {
    const current = banner;
    banner = null;
    if (current && typeof current.destroy === 'function') {
      try {
        current.destroy();
      } catch {
        /* best effort */
      }
    }
    if (slot) {
      slot.hidden = true;
      clearChildren(slot);
    }
  }

  function refreshLocale() {
    if (!banner) return;
    try {
      banner.setLocale?.(getLocale());
    } catch {
      /* best effort */
    }
  }

  function dispose() {
    close();
    disposed = true;
    if (slot && slot.parentNode && typeof slot.parentNode.removeChild === 'function') {
      slot.parentNode.removeChild(slot);
    }
    slot = null;
  }

  return {
    open,
    close,
    refreshLocale,
    dispose,
    getSlot: () => slot,
    getBanner: () => banner,
    isMounted: () => Boolean(banner)
  };
}
