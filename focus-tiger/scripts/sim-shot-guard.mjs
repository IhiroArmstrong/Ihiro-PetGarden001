#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared screenshot helper for simulated manual tests.
 *
 *   const guard = createShotGuard({ dir: '/workspace/_tmp-shots/<task>' });
 *   await guard.capture(page, 'home');
 *   guard.cleanup(['home']);   // keep <= 2 representative images
 *
 * - capture(): one round may take at most maxShots (default 8) screenshots.
 *   The shot that would exceed the limit throws BEFORE page.screenshot runs.
 * - cleanup(keepNames): deletes extra images (.png/.jpg/.jpeg/.webp, top level
 *   of dir) so at most keepOnCleanup (default 2) remain.
 *   * keepNames given (non-empty): keep files whose basename matches (with or
 *     without extension); delete every other image. More names than
 *     keepOnCleanup throws.
 *   * keepNames omitted or empty: keep the keepOnCleanup most recently modified
 *     images (ties: name descending), delete the rest.
 */

import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';

export const DEFAULT_MAX_SHOTS = 8;
export const DEFAULT_KEEP_ON_CLEANUP = 2;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;

function assertInt(value, name, min) {
  if (!Number.isInteger(value) || value < min) {
    throw new Error('createShotGuard: ' + name + ' must be an integer >= ' + min + ', got ' + String(value));
  }
}

function normalizeName(name) {
  if (typeof name !== 'string' || name.trim() === '') throw new Error('capture: name must be a non-empty string');
  const n = name.trim();
  if (isAbsolute(n) || n.includes('/') || n.includes('\\') || n === '.' || n === '..' || n.includes('..')) {
    throw new Error('capture: name must be a plain file name without path segments: ' + name);
  }
  return IMAGE_EXT_RE.test(n) ? n : n + '.png';
}

function stripExt(n) {
  return n.replace(IMAGE_EXT_RE, '');
}

export function createShotGuard({ dir, maxShots = DEFAULT_MAX_SHOTS, keepOnCleanup = DEFAULT_KEEP_ON_CLEANUP } = {}) {
  if (typeof dir !== 'string' || dir.trim() === '') throw new Error('createShotGuard: dir is required');
  assertInt(maxShots, 'maxShots', 1);
  assertInt(keepOnCleanup, 'keepOnCleanup', 0);
  const root = resolve(dir);
  const shots = [];

  function listImages() {
    if (!existsSync(root)) return [];
    return readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isFile() && IMAGE_EXT_RE.test(e.name))
      .map((e) => {
        const p = join(root, e.name);
        return { name: e.name, path: p, mtimeMs: statSync(p).mtimeMs };
      });
  }

  return {
    dir: root,
    maxShots,
    keepOnCleanup,
    get count() {
      return shots.length;
    },
    get shots() {
      return [...shots];
    },

    async capture(page, name, options) {
      const file = normalizeName(name);
      if (!page || typeof page.screenshot !== 'function') throw new Error('capture: page with screenshot() is required');
      if (shots.length + 1 > maxShots) {
        throw new Error(
          'sim-shot-guard: screenshot limit reached (' + shots.length + '/' + maxShots + '); refusing to capture "' + file + '". ' +
            '单轮模拟测试读图硬上限 ' + maxShots + ' 张，请停止截图并先写结论'
        );
      }
      mkdirSync(root, { recursive: true });
      const targetPath = join(root, file);
      await page.screenshot({ path: targetPath, ...(options || {}) });
      shots.push(targetPath);
      return targetPath;
    },

    cleanup(keepNames = []) {
      if (keepNames == null) keepNames = [];
      if (!Array.isArray(keepNames)) throw new Error('cleanup: keepNames must be an array');
      if (keepNames.length > keepOnCleanup) {
        throw new Error('cleanup: keepNames has ' + keepNames.length + ' entries, more than keepOnCleanup ' + keepOnCleanup);
      }
      const images = listImages();
      let keep;
      if (keepNames.length) {
        const wanted = new Set(keepNames.map((k) => basename(String(k))));
        keep = images.filter((f) => wanted.has(f.name) || wanted.has(stripExt(f.name)));
      } else {
        keep = [...images]
          .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name))
          .slice(0, keepOnCleanup);
      }
      const keepSet = new Set(keep.map((f) => f.path));
      const removed = [];
      for (const f of images) {
        if (keepSet.has(f.path)) continue;
        unlinkSync(f.path);
        removed.push(f.path);
      }
      return { kept: keep.map((f) => f.path).sort(), removed: removed.sort() };
    }
  };
}
