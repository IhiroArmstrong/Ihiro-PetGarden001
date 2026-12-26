/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unambiguous DMG discovery for the notarize / staple prep scripts.
 *
 * The shared `findReleaseDmg` in src/core/packSignatureInspect.js returns the
 * first `.dmg` readdir happens to list, so a stale DMG left in
 * desktop/release can be silently notarized or stapled instead of the fresh
 * pack. This helper keeps the 0 / 1 DMG behaviour identical and refuses to
 * guess when more than one `.dmg` is present.
 */

import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Sorted non-blockmap `.dmg` file names directly inside `releaseDir`. */
export function listReleaseDmgs(releaseDir) {
  if (!releaseDir || !existsSync(releaseDir)) return [];
  return readdirSync(releaseDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.endsWith('.dmg') && !name.endsWith('.blockmap'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * 0 DMGs → '' (callers print "no DMG in desktop/release").
 * 1 DMG → its path.
 * >1 DMGs → throws, listing every conflicting file name.
 */
export function findReleaseDmg(releaseDir) {
  const names = listReleaseDmgs(releaseDir);
  if (names.length === 0) return '';
  if (names.length === 1) return path.join(releaseDir, names[0]);
  const listed = names.map((name) => `  - ${name}`).join('\n');
  const err = new Error(
    `ambiguous DMG: ${names.length} .dmg files in ${releaseDir}; refusing to guess which one to use.\n` +
      `${listed}\n` +
      'Remove stale .dmg files from desktop/release so only the intended DMG remains, ' +
      'or pass the DMG path explicitly as the first argument.'
  );
  err.code = 'FT_AMBIGUOUS_RELEASE_DMG';
  err.candidates = names;
  throw err;
}

/** An explicit CLI path always wins and skips discovery, even if release/ holds several DMGs. */
export function resolveReleaseDmg(releaseDir, explicitPath) {
  if (explicitPath) return explicitPath;
  return findReleaseDmg(releaseDir);
}
