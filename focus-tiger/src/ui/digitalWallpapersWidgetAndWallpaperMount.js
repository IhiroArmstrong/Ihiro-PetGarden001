/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K3b — mount the Quiet Wisdom wallpaper card and the Apple Widget card
 * inside the Digital wallpapers card, wired end to end:
 *
 *   Quiet Wisdom card "Set as desktop wallpaper"
 *     -> renderQuietWisdomWallpaperPng (offline 16:10 PNG)
 *     -> wallpaperRendererBridge applyQuietWisdomWallpaper (validated PNG)
 *     -> window.desktopShell.applyQuietWisdomWallpaper (desktop app only)
 *
 *   Quiet Wisdom card "Reveal in Finder"
 *     -> window.desktopShell.revealQuietWisdomWallpaperInFinder (desktop app only)
 *
 *   Apple Widget card "Sync"
 *     -> widgetSnapshotRendererBridge syncWidgetSnapshot
 *     -> window.desktopShell.writeWidgetSnapshot (desktop app only)
 *
 * On the Web (or an older preload without these methods) every action degrades
 * gently: the Quiet Wisdom PNG is offered as a browser download and the card
 * shows its own localized "available in the desktop app" notice; nothing throws
 * and no raw system / IPC error is shown. No storage, no network.
 */

import { getLocale } from '../locales/i18n.js';
import { createQuietWisdomWallpaperCardUI } from './QuietWisdomWallpaperCardUI.js';
import { createAppleWidgetCardUI } from './AppleWidgetCardUI.js';
import { renderQuietWisdomWallpaperPng } from '../core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.js';
import { applyQuietWisdomWallpaper } from '../core/quietWisdomWallpaper/wallpaperRendererBridge.js';
import { syncWidgetSnapshot } from '../core/appleWidget/widgetSnapshotRendererBridge.js';

export const DIGITAL_WALLPAPERS_COMPANION_CLASS = 'digital-wallpapers-card__companions';
export const QUIET_WISDOM_WALLPAPER_DOWNLOAD_NAME = 'quiet-wisdom-wallpaper.png';

const UNAVAILABLE = Object.freeze({ ok: false, status: 'unavailable' });
const FAILED = Object.freeze({ ok: false, status: 'failed' });

function safeWindow(windowObj) {
  if (windowObj) return windowObj;
  try {
    return typeof window !== 'undefined' ? window : null;
  } catch {
    return null;
  }
}

function shellMethod(windowObj, names) {
  const win = safeWindow(windowObj);
  try {
    const shell = win?.desktopShell;
    if (!shell) return null;
    for (const name of names) {
      const fn = shell?.[name];
      if (typeof fn === 'function') return { shell, name };
    }
  } catch {
    return null;
  }
  return null;
}

function isUnavailable(result) {
  return Boolean(result && typeof result === 'object' &&
    (result.status === 'unavailable' || result.reason === 'desktop_shell_unavailable'));
}

function isFailure(result) {
  return result === false ||
    (result && typeof result === 'object' && (result.ok === false || result.status === 'failed'));
}

/**
 * Offer the rendered PNG as a browser download (Web fallback).
 * @returns {boolean} true when a download was started.
 */
export function downloadQuietWisdomWallpaperPng(dataUrl, deps = {}) {
  try {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return false;
    const doc = deps.document || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.createElement !== 'function') return false;
    const anchor = doc.createElement('a');
    if (!anchor || typeof anchor.click !== 'function') return false;
    anchor.href = dataUrl;
    anchor.download = QUIET_WISDOM_WALLPAPER_DOWNLOAD_NAME;
    anchor.rel = 'noopener';
    if (anchor.style) anchor.style.display = 'none';
    try { doc.body?.appendChild?.(anchor); } catch { /* optional */ }
    anchor.click();
    try { anchor.remove?.(); } catch { /* optional */ }
    return true;
  } catch {
    return false;
  }
}

/**
 * Build the Quiet Wisdom card action handlers.
 * @param {object} [deps]
 */
export function createQuietWisdomWallpaperActions(deps = {}) {
  const renderPng = typeof deps.renderPng === 'function' ? deps.renderPng : renderQuietWisdomWallpaperPng;
  const applyWallpaper = typeof deps.applyWallpaper === 'function' ? deps.applyWallpaper : applyQuietWisdomWallpaper;
  const downloadPng = typeof deps.downloadPng === 'function' ? deps.downloadPng : downloadQuietWisdomWallpaperPng;

  async function onApplyWallpaper(payload = {}) {
    try {
      const renderOptions = {
        palette: payload.palette,
        margin: payload.margin,
        quote: payload.quote,
        attribution: payload.attribution,
        locale: payload.locale
      };
      if (typeof deps.canvasFactory === 'function') renderOptions.canvasFactory = deps.canvasFactory;
      let rendered;
      try {
        rendered = renderPng(renderOptions);
      } catch {
        rendered = null;
      }
      if (!rendered || rendered.ok !== true || typeof rendered.dataUrl !== 'string') {
        return { ...FAILED, reason: rendered?.reason || 'render-failed' };
      }

      // Clicking "Set as desktop wallpaper" is the user's explicit confirmation.
      const state = {
        confirmed: true,
        quote: payload.quote,
        dataUrl: rendered.dataUrl,
        aspectRatio: '16:10'
      };
      const bridgeOptions = { ...(deps.bridgeOptions || {}) };
      if (deps.windowObj) bridgeOptions.windowObj = deps.windowObj;

      let result;
      try {
        result = await applyWallpaper(state, bridgeOptions);
      } catch {
        result = { ok: false, status: 'failed' };
      }

      if (result && result.ok === true && result.status === 'applied') {
        return { ok: true, status: 'applied', rendered };
      }
      if (isUnavailable(result)) {
        let downloaded = false;
        try {
          downloaded = Boolean(downloadPng(rendered.dataUrl, { document: deps.document }));
        } catch {
          downloaded = false;
        }
        return { ...UNAVAILABLE, downloaded, rendered };
      }
      return { ...FAILED, reason: result?.reason, rendered };
    } catch {
      return { ...FAILED };
    }
  }

  async function onRevealInFinder(payload = {}) {
    try {
      const found = shellMethod(deps.windowObj, ['revealQuietWisdomWallpaperInFinder', 'revealInFinder']);
      if (!found) return { ...UNAVAILABLE };
      // The desktop reveal accepts the card description only when action === 'reveal'.
      const request = {
        action: 'reveal',
        palette: payload.palette,
        margin: payload.margin,
        quote: payload.quote,
        attribution: payload.attribution,
        locale: payload.locale,
        aspectRatio: payload.aspectRatio || '16:10'
      };
      let result;
      try {
        result = await found.shell[found.name](request);
      } catch {
        return { ...FAILED };
      }
      if (isUnavailable(result)) return { ...UNAVAILABLE };
      if (isFailure(result)) return { ...FAILED };
      return { ok: true, status: 'revealed' };
    } catch {
      return { ...FAILED };
    }
  }

  async function onResetDefault() {
    // The card already restores its own preview defaults; nothing is stored.
    return { ok: true, status: 'reset' };
  }

  return { onApplyWallpaper, onRevealInFinder, onResetDefault };
}

/**
 * Desktop-shell adapter for the Apple Widget card. The widget writer is only a
 * function while the real desktop shell exposes it, so on the Web the card finds
 * no writer and shows its own gentle "available in the Mac app" notice.
 * @param {object} [deps]
 */
export function createAppleWidgetShellAdapter(deps = {}) {
  const syncSnapshot = typeof deps.syncSnapshot === 'function' ? deps.syncSnapshot : syncWidgetSnapshot;
  const adapter = {};
  Object.defineProperty(adapter, 'writeWidgetSnapshot', {
    enumerable: true,
    get() {
      if (!shellMethod(deps.windowObj, ['writeWidgetSnapshot'])) return undefined;
      return async (payload) => {
        // The widget card reports dayPhase: null when its snapshot has none;
        // the bridge rejects an explicit null, so drop it and let the bridge
        // derive the phase from the current time.
        let state = payload;
        if (payload && typeof payload === 'object' && !Array.isArray(payload) &&
            !['morning', 'afternoon', 'evening', 'night'].includes(payload.dayPhase)) {
          state = { ...payload };
          delete state.dayPhase;
        }
        const bridgeOptions = { ...(deps.bridgeOptions || {}) };
        if (deps.windowObj) bridgeOptions.windowObj = deps.windowObj;
        try {
          return await syncSnapshot(state, bridgeOptions);
        } catch {
          return { ok: false, status: 'failed' };
        }
      };
    }
  });
  return adapter;
}

function currentLocale(explicit) {
  if (explicit) return explicit;
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}

/**
 * Mount both companion cards into host.
 * @param {Element} host
 * @param {object} [options]
 */
export function mountDigitalWallpapersCompanionCards(host, options = {}) {
  if (!host || typeof host.appendChild !== 'function') return null;
  const doc = options.document || host.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc || typeof doc.createElement !== 'function') return null;

  const locale = currentLocale(options.locale);
  const deps = {
    windowObj: options.windowObj,
    document: doc,
    renderPng: options.renderPng,
    applyWallpaper: options.applyWallpaper,
    downloadPng: options.downloadPng,
    canvasFactory: options.canvasFactory,
    bridgeOptions: options.bridgeOptions
  };
  const actions = createQuietWisdomWallpaperActions(deps);

  const qwHost = doc.createElement('div');
  qwHost.className = 'digital-wallpapers-card__companion digital-wallpapers-card__companion--quiet-wisdom';
  const widgetHost = doc.createElement('div');
  widgetHost.className = 'digital-wallpapers-card__companion digital-wallpapers-card__companion--apple-widget';
  host.appendChild(qwHost);
  host.appendChild(widgetHost);

  let quietWisdomCard = null;
  let appleWidgetCard = null;
  try {
    quietWisdomCard = createQuietWisdomWallpaperCardUI(qwHost, {
      locale,
      ...(options.quietWisdom || {}),
      onApplyWallpaper: actions.onApplyWallpaper,
      onRevealInFinder: actions.onRevealInFinder,
      onResetDefault: actions.onResetDefault
    });
  } catch {
    quietWisdomCard = null;
  }
  try {
    appleWidgetCard = createAppleWidgetCardUI({
      container: widgetHost,
      doc,
      locale,
      desktopShell: createAppleWidgetShellAdapter({
        windowObj: options.windowObj,
        syncSnapshot: options.syncSnapshot,
        bridgeOptions: options.bridgeOptions
      }),
      ...(options.appleWidget || {})
    });
  } catch {
    appleWidgetCard = null;
  }

  const handle = {
    host,
    quietWisdomCard,
    appleWidgetCard,
    destroyed: false,
    setLocale(next) {
      if (handle.destroyed) return;
      const lang = currentLocale(next);
      try { quietWisdomCard?.setLocale?.(lang); } catch { /* gentle */ }
      try { appleWidgetCard?.setLocale?.(lang); } catch { /* gentle */ }
    },
    destroy() {
      if (handle.destroyed) return;
      handle.destroyed = true;
      try { quietWisdomCard?.destroy?.(); } catch { /* gentle */ }
      try { appleWidgetCard?.destroy?.(); } catch { /* gentle */ }
      quietWisdomCard = null;
      appleWidgetCard = null;
      handle.quietWisdomCard = null;
      handle.appleWidgetCard = null;
      for (const node of [qwHost, widgetHost]) {
        try {
          if (node.parentNode) node.parentNode.removeChild(node);
          else node.remove?.();
        } catch { /* gentle */ }
      }
    }
  };
  return handle;
}
