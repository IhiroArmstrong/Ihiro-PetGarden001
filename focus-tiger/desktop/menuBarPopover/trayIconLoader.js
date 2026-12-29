/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';

export const MENU_BAR_ICON_1X_FILE = 'yin-menubar.png';
export const MENU_BAR_ICON_2X_FILE = 'yin-menubar@2x.png';
export const MENU_BAR_AVATAR_FILE = 'yin-popover-avatar.png';
export const MENU_BAR_ICON_LOGICAL_SIZE = 22;

/**
 * Resolve bundled colorful Retina menu bar icon paths next to desktop/main.js.
 *
 * @param {{ desktopDir: string, existsSync?: (p: string) => boolean }} opts
 * @returns {{ icon1x: string | null, icon2x: string | null, avatar: string | null }}
 */
export function resolveMenuBarTrayIconPaths(opts) {
  try {
    if (!opts || typeof opts !== 'object' || typeof opts.desktopDir !== 'string') {
      return { icon1x: null, icon2x: null, avatar: null };
    }
    const exists = opts.existsSync ?? fs.existsSync;
    const assetsDir = path.join(opts.desktopDir, 'menuBarPopover', 'assets');
    const icon1xCandidate = path.join(assetsDir, MENU_BAR_ICON_1X_FILE);
    const icon2xCandidate = path.join(assetsDir, MENU_BAR_ICON_2X_FILE);
    const avatarCandidate = path.join(assetsDir, MENU_BAR_AVATAR_FILE);
    return {
      icon1x: exists(icon1xCandidate) ? icon1xCandidate : null,
      icon2x: exists(icon2xCandidate) ? icon2xCandidate : null,
      avatar: exists(avatarCandidate) ? avatarCandidate : null
    };
  } catch {
    return { icon1x: null, icon2x: null, avatar: null };
  }
}

/**
 * Build a full-color Retina Electron NativeImage for the macOS menu bar tray.
 * Explicitly NEVER calls setTemplateImage(true) so Yin stays warm and colorful.
 *
 * @param {{
 *   desktopDir: string,
 *   nativeImage: { createEmpty: () => any, createFromPath?: (p: string) => any },
 *   existsSync?: (p: string) => boolean,
 *   readFileSync?: (p: string) => Buffer
 * }} opts
 * @returns {any | null}
 */
export function loadMenuBarTrayIcon(opts) {
  try {
    if (!opts || !opts.nativeImage) return null;
    const { icon1x, icon2x } = resolveMenuBarTrayIconPaths(opts);
    if (!icon1x && !icon2x) return null;

    const readFile = opts.readFileSync ?? fs.readFileSync;
    const img = opts.nativeImage.createEmpty();
    let added = false;

    if (typeof img?.addRepresentation === 'function') {
      if (icon1x) {
        const buf1x = readFile(icon1x);
        if (buf1x && buf1x.length > 0) {
          img.addRepresentation({
            scaleFactor: 1.0,
            width: MENU_BAR_ICON_LOGICAL_SIZE,
            height: MENU_BAR_ICON_LOGICAL_SIZE,
            buffer: buf1x
          });
          added = true;
        }
      }
      if (icon2x) {
        const buf2x = readFile(icon2x);
        if (buf2x && buf2x.length > 0) {
          img.addRepresentation({
            scaleFactor: 2.0,
            width: MENU_BAR_ICON_LOGICAL_SIZE * 2,
            height: MENU_BAR_ICON_LOGICAL_SIZE * 2,
            buffer: buf2x
          });
          added = true;
        }
      }
      if (added && typeof img.isEmpty === 'function' && !img.isEmpty()) {
        return img;
      }
    }

    const fallbackPath = icon1x || icon2x;
    if (fallbackPath && typeof opts.nativeImage.createFromPath === 'function') {
      const fromPath = opts.nativeImage.createFromPath(fallbackPath);
      if (fromPath && typeof fromPath.isEmpty === 'function' && !fromPath.isEmpty()) {
        return fromPath;
      }
    }
    return null;
  } catch {
    return null;
  }
}
