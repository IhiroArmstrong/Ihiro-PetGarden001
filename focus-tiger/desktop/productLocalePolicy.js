/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Product UI locale for tray / Mac app menu (no Electron import — unit-testable).
 * Ready product locales are en + ja. Never follow OS Chinese when product is en/ja.
 */

// Implementation lives in trayPolicy.js, which desktop/package.json `build.files`
// already packs. A separate root file here was left out of that allowlist, so the
// packaged mac app failed on main.js's static import. Keep this module as a
// re-export so existing imports and tests stay stable.
export {
  productLocalePrefsPath,
  normalizeProductLocale,
  loadProductLocalePrefs,
  saveProductLocalePrefs,
  resolveTrayMenuLocale
} from './trayPolicy.js';
