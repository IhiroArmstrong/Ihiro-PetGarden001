/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Electron tray / Mac app menu follow product locale (not OS). */
export function syncDesktopProductLocale(locale) {
  try {
    const shell = typeof window !== 'undefined' ? window.desktopShell : null;
    if (shell && typeof shell.setProductLocale === 'function') {
      void shell.setProductLocale(locale);
    }
  } catch {
    /* web / missing bridge */
  }
}

/**
 * @param {{ getLocale: () => string, onLocaleChange: (cb: (locale: string) => void) => void }} deps
 */
export function wireDesktopProductLocaleSync(deps) {
  syncDesktopProductLocale(deps.getLocale());
  deps.onLocaleChange((locale) => {
    syncDesktopProductLocale(locale);
  });
}