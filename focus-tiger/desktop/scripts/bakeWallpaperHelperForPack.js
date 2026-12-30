/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153 — pack-time compile and sign of the macOS wallpaper helper.
 *
 * On macOS this compiles native/macos-extensions/SamatiaWallpaperHelper.swift
 * into native/wallpaper-prebuilt/samatia-wallpaper-helper (gitignored) and signs
 * it as a command-line tool without sandbox entitlements, matching the manual
 * steps in native/macos-extensions/README.md. embedMacNativeExtensionsAfterPack.js
 * then copies it into Samatia.app/Contents/MacOS/ before electron-builder signs.
 *
 * On other platforms the command exits 0 with a skip message, so it can run
 * ahead of packaging anywhere. A compile or signing failure on macOS is
 * reported but does not fail packaging: the app then falls back to revealing
 * the saved wallpaper in Finder, exactly as when the helper is absent.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WALLPAPER_HELPER_BIN_NAME = 'samatia-wallpaper-helper';
export const WALLPAPER_HELPER_IDENTIFIER = 'com.twinsology.samatia.wallpaper-helper';
export const WALLPAPER_HELPER_PREBUILT_DIR = 'wallpaper-prebuilt';
export const DEFAULT_MIN_MACOS_VERSION = '13.0';

const DEFAULT_DESKTOP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} [desktopDir] */
export function wallpaperHelperSourcePath(desktopDir = DEFAULT_DESKTOP_DIR) {
  return path.join(desktopDir, 'native', 'macos-extensions', 'SamatiaWallpaperHelper.swift');
}

/** @param {string} [desktopDir] */
export function wallpaperHelperPrebuiltPath(desktopDir = DEFAULT_DESKTOP_DIR) {
  return path.join(desktopDir, 'native', WALLPAPER_HELPER_PREBUILT_DIR, WALLPAPER_HELPER_BIN_NAME);
}

/**
 * @param {{ outputBinPath: string, sourcePath: string, minMacosVersion?: string }} opts
 * @returns {string[]}
 */
export function buildWallpaperSwiftcArgs({ outputBinPath, sourcePath, minMacosVersion = DEFAULT_MIN_MACOS_VERSION }) {
  return [
    'swiftc',
    '-O',
    '-parse-as-library',
    '-target',
    'arm64-apple-macos' + minMacosVersion,
    '-module-name',
    'SamatiaWallpaperHelper',
    '-framework',
    'Foundation',
    '-framework',
    'AppKit',
    sourcePath,
    '-o',
    outputBinPath
  ];
}

/**
 * @param {{ binPath: string, signIdentity?: string }} opts
 * @returns {string[]}
 */
export function buildWallpaperCodesignArgs({ binPath, signIdentity = '-' }) {
  const identity = String(signIdentity || '-').trim() || '-';
  const args = ['--force', '--identifier', WALLPAPER_HELPER_IDENTIFIER];
  if (identity !== '-') args.push('--options', 'runtime', '--timestamp');
  args.push('--sign', identity, binPath);
  return args;
}

/**
 * @param {object} [options]
 * @param {string} [options.desktopDir]
 * @param {string} [options.platform]
 * @param {string} [options.signIdentity]
 * @param {typeof fs} [options.fs]
 * @param {typeof spawnSync} [options.spawnSync]
 */
export function bakeWallpaperHelper(options = {}) {
  const desktopDir = options.desktopDir || DEFAULT_DESKTOP_DIR;
  const platform = options.platform ?? process.platform;
  const fsImpl = options.fs ?? fs;
  const spawnSyncImpl = options.spawnSync ?? spawnSync;
  const signIdentity = options.signIdentity || '-';
  const sourcePath = wallpaperHelperSourcePath(desktopDir);
  const binPath = wallpaperHelperPrebuiltPath(desktopDir);

  if (platform !== 'darwin') {
    return {
      ok: true,
      skipped: true,
      reason: 'platform_not_darwin',
      binPath,
      message: 'wallpaper helper bake: skipped on "' + platform + '"; compile it on macOS with Xcode Command Line Tools.'
    };
  }
  if (!fsImpl.existsSync(sourcePath)) {
    return { ok: false, skipped: false, reason: 'source_missing', binPath, message: 'wallpaper helper bake: missing ' + sourcePath };
  }

  fsImpl.mkdirSync(path.dirname(binPath), { recursive: true });
  const [swiftc, ...swiftcArgs] = buildWallpaperSwiftcArgs({ outputBinPath: binPath, sourcePath });
  const compile = spawnSyncImpl('xcrun', [swiftc, ...swiftcArgs], { encoding: 'utf8', timeout: 180_000 });
  if (!compile || compile.status !== 0) {
    const detail = compile?.stderr?.trim() || compile?.stdout?.trim() || compile?.error?.message || 'swiftc_failed';
    return { ok: false, skipped: false, reason: 'swiftc_failed', binPath, message: 'wallpaper helper bake: swiftc failed: ' + detail };
  }
  fsImpl.chmodSync(binPath, 0o755);

  const sign = spawnSyncImpl('codesign', buildWallpaperCodesignArgs({ binPath, signIdentity }), {
    encoding: 'utf8',
    timeout: 60_000
  });
  if (!sign || sign.status !== 0) {
    const detail = sign?.stderr?.trim() || sign?.stdout?.trim() || sign?.error?.message || 'codesign_failed';
    return { ok: false, skipped: false, reason: 'codesign_failed', binPath, message: 'wallpaper helper bake: codesign failed: ' + detail };
  }
  return { ok: true, skipped: false, reason: null, binPath, message: 'wallpaper helper bake: built and signed ' + binPath };
}

const isDirectMain =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectMain) {
  const argv = process.argv.slice(2);
  const signIndex = argv.indexOf('--sign-identity');
  const signIdentity =
    signIndex >= 0 && argv[signIndex + 1] ? argv[signIndex + 1] : process.env.SAMATIA_WALLPAPER_SIGN_IDENTITY || '-';
  const result = bakeWallpaperHelper({ signIdentity });
  if (result.ok) console.log(result.message);
  else console.warn(result.message + ' (packaging continues; wallpaper falls back to Finder reveal)');
  process.exit(0);
}
