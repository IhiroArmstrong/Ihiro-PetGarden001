/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Register the network-only service worker (production only).
 * Never register under Vite dev — SW would fight HMR.
 * Never register inside the Electron shell (custom protocol + extraResources).
 *
 * @param {{
 *   isProd?: boolean,
 *   isDesktop?: boolean,
 *   register?: ((url: string) => Promise<unknown>) | null,
 * }} [options]
 * @returns {Promise<unknown | null>}
 */
export function registerServiceWorker(options = {}) {
  const isDesktop =
    typeof options.isDesktop === 'boolean'
      ? options.isDesktop
      : Boolean(globalThis.desktopShell?.isDesktop);
  if (isDesktop) {
    return Promise.resolve(null);
  }
  const isProd =
    typeof options.isProd === 'boolean'
      ? options.isProd
      : Boolean(import.meta.env?.PROD);
  const onFailure = (err) => {
    console.warn('[pwa] service worker registration failed', err);
    return null;
  };
  try {
    const register =
      options.register !== undefined
        ? options.register
        : typeof navigator !== 'undefined' && navigator.serviceWorker
          ? (url) => navigator.serviceWorker.register(url)
          : null;

    if (!isProd || typeof register !== 'function') {
      return Promise.resolve(null);
    }

    // Promise.resolve().then(...) also turns a synchronous throw into a rejection.
    return Promise.resolve()
      .then(() => register('/sw.js'))
      .catch(onFailure);
  } catch (err) {
    // e.g. reading navigator.serviceWorker throws SecurityError.
    return Promise.resolve(onFailure(err));
  }
}
