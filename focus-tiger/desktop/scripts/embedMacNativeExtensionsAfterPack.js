/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * electron-builder afterPack hook (T153).
 *
 * Copies the baked wallpaper helper into <Product>.app/Contents/MacOS/, which is
 * where desktop/widgetAndWallpaperIpc.js looks for it (next to the app
 * executable). afterPack runs before electron-builder signs the app, so the
 * helper is signed together with the bundle.
 *
 * When no baked helper exists the hook does nothing and packaging continues.
 * Widget and App Intents extensions are NOT embedded here: they need their own
 * sandbox + App Group entitlements and must be signed inside-out after the
 * Electron build (see native/macos-extensions/README.md).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WALLPAPER_HELPER_BIN_NAME, wallpaperHelperPrebuiltPath } from './bakeWallpaperHelperForPack.js';

const DEFAULT_DESKTOP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @param {{ electronPlatformName?: string, appOutDir?: string, packager?: any }} context
 * @param {{ desktopDir?: string, fs?: typeof fs, productFilename?: string }} [options]
 */
export function embedWallpaperHelper(context = {}, options = {}) {
  const fsImpl = options.fs ?? fs;
  if (context.electronPlatformName !== 'darwin') {
    return { embedded: false, reason: 'platform_not_darwin' };
  }
  if (typeof context.appOutDir !== 'string' || !context.appOutDir) {
    return { embedded: false, reason: 'missing_app_out_dir' };
  }
  const source = wallpaperHelperPrebuiltPath(options.desktopDir || DEFAULT_DESKTOP_DIR);
  if (!fsImpl.existsSync(source)) {
    return { embedded: false, reason: 'helper_not_baked', source };
  }
  const productFilename =
    options.productFilename || context.packager?.appInfo?.productFilename || 'Samatia';
  const macosDir = path.join(context.appOutDir, productFilename + '.app', 'Contents', 'MacOS');
  if (!fsImpl.existsSync(macosDir)) {
    return { embedded: false, reason: 'macos_dir_missing', target: macosDir };
  }
  const target = path.join(macosDir, WALLPAPER_HELPER_BIN_NAME);
  fsImpl.copyFileSync(source, target);
  fsImpl.chmodSync(target, 0o755);
  return { embedded: true, reason: null, target };
}

/** @param {any} context */
export default async function afterPack(context) {
  const result = embedWallpaperHelper(context);
  if (result.embedded) console.log('  • embedded wallpaper helper  target=' + result.target);
  else if (context?.electronPlatformName === 'darwin') {
    console.log('  • wallpaper helper not embedded (' + result.reason + '); wallpaper apply falls back to Finder reveal');
  }
  return result;
}
