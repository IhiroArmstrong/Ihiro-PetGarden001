/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';

/**
 * Step B tray policy (no Electron import — unit-testable).
 */

/** Dock / menu bar / tray tooltip / About panel. Packaged `productName` must match. */
export const DESKTOP_DISPLAY_NAME = 'Samatia';

export const HIDE_REASON_TRAY = 'tray';
export const HIDE_REASON_NONE = 'none';

/**
 * Red-close hides to tray unless the user chose Quit.
 *
 * @param {{ isQuitting?: boolean }} [state]
 * @returns {boolean}
 */
export function shouldQuitOnWindowClose(state = {}) {
  return Boolean(state.isQuitting);
}

/**
 * @param {unknown} reason
 * @returns {boolean}
 */
export function isTrayHideReason(reason) {
  return reason === HIDE_REASON_TRAY;
}

/**
 * Native tray labels. Web i18n is not available in the main process.
 *
 * @param {string} [locale]
 * @returns {{ show: string, quit: string, preferences: string, alwaysOnTop: string, companionWindow: string, sitFullscreen: string, floatingMarker: string, hideInFullScreen: string }}
 */
export function trayMenuLabels(locale = '') {
  const tag = String(locale || '').toLowerCase();
  if (tag.startsWith('ja')) {
    return {
      show: '表示',
      quit: '終了',
      preferences: '設定…',
      alwaysOnTop: '常に手前に表示',
      companionWindow: 'ほどよい伴走ウィンドウ',
      sitFullscreen: '全画面で静坐',
      floatingMarker: 'フローティング同伴を表示',
      hideInFullScreen: 'フルスクリーンでは隠す'
    };
  }
  if (tag.startsWith('zh')) {
    return {
      show: '显示',
      quit: '退出',
      preferences: '偏好设置…',
      alwaysOnTop: '始终在最前',
      companionWindow: '适中陪伴窗',
      sitFullscreen: '全屏静坐',
      floatingMarker: '显示悬浮陪伴',
      hideInFullScreen: '全屏时隐藏'
    };
  }
  return {
    show: 'Show',
    quit: 'Quit',
    preferences: 'Preferences…',
    alwaysOnTop: 'Keep in front',
    companionWindow: 'Companion window',
    sitFullscreen: 'Sit fullscreen',
    floatingMarker: 'Show floating companion',
    hideInFullScreen: 'Hide while fullscreen'
  };
}

/**
 * Product UI locale for tray / Mac app menu. Packed with trayPolicy.js because
 * desktop/package.json build.files lists trayPolicy.js but not productLocalePolicy.js.
 */

/**
 * @param {string} userDataDir
 * @returns {string}
 */
export function productLocalePrefsPath(userDataDir) {
  return path.join(userDataDir, 'product-locale.json');
}

/**
 * @param {unknown} raw
 * @returns {'en' | 'ja'}
 */
export function normalizeProductLocale(raw) {
  const tag = String(raw || '')
    .trim()
    .toLowerCase();
  if (tag === 'ja' || tag.startsWith('ja-')) return 'ja';
  return 'en';
}

/**
 * @param {string} userDataDir
 * @returns {'en' | 'ja'}
 */
export function loadProductLocalePrefs(userDataDir) {
  try {
    const raw = JSON.parse(fs.readFileSync(productLocalePrefsPath(userDataDir), 'utf8'));
    return normalizeProductLocale(raw?.locale);
  } catch {
    return 'en';
  }
}

/**
 * @param {string} userDataDir
 * @param {{ locale?: string }} prefs
 * @returns {{ locale: 'en' | 'ja' }}
 */
export function saveProductLocalePrefs(userDataDir, prefs) {
  const next = { locale: normalizeProductLocale(prefs?.locale) };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(productLocalePrefsPath(userDataDir), `${JSON.stringify(next)}\n`);
  return next;
}

/**
 * Tray / product-written menu labels follow the product locale only.
 * OS app.getLocale() is ignored so a Chinese Mac with English product stays English.
 * @param {{ productLocale?: string, appLocale?: string }} [input]
 * @returns {'en' | 'ja'}
 */
export function resolveTrayMenuLocale(input = {}) {
  return normalizeProductLocale(input.productLocale);
}

/**
 * P1-2: tray icon location. Packaged builds ship `../dist` as `<app>/dist`
 * next to main.js (build.files from ../dist → dist); dev reads `public/`.
 * Returns null when the file is missing so callers can degrade gracefully.
 *
 * @param {{ desktopDir: string, isPackaged: boolean, existsSync?: (p: string) => boolean }} opts
 * @returns {string | null}
 */
export function resolveTrayIconPath(opts) {
  // Missing / non-object options or a non-string desktopDir degrade to null
  // (callers already treat null as "no icon") instead of throwing.
  try {
    if (!opts || typeof opts !== 'object') return null;
    const desktopDir = opts.desktopDir;
    if (typeof desktopDir !== 'string') return null;
    const exists = opts.existsSync ?? fs.existsSync;
    const candidate = opts.isPackaged
      ? path.join(desktopDir, 'dist', 'icons', 'pwa-192.png')
      : path.join(desktopDir, '..', 'public', 'icons', 'pwa-192.png');
    return exists(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * T132 menu bar tray entry label for the Three Breaths clear-screen session.
 * Kept separate from trayMenuLabels() so the existing eight-label contract stays unchanged.
 *
 * @param {string} [locale]
 * @returns {string}
 */
export function threeBreathsTrayLabel(locale = '') {
  const tag = String(locale || '').toLowerCase();
  if (tag.startsWith('ja')) return '三息';
  if (tag.startsWith('zh')) return '三息清屏';
  return 'Three Breaths';
}
