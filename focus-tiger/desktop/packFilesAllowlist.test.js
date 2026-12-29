/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Packaged mac app startup guard.
 *
 * desktop/package.json `build.files` is an allowlist (electron-builder only
 * prepends the match-all glob when the list is empty or ignore-only). Every local module
 * that the packaged main process loads must match that list, otherwise the
 * app fails at launch with ERR_MODULE_NOT_FOUND.
 *
 * Regression: productLocalePolicy.js (added in f562ff03) was imported by
 * main.js but missing from build.files.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));

function readPackFilePatterns() {
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
  return (pkg.build?.files || []).filter((p) => typeof p === 'string');
}

/** Minimal glob → RegExp for the pattern shapes used in build.files. */
function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else {
        re += '[^/]*';
      }
    } else if ('.+?^${}()|[]\\'.includes(c)) {
      re += '\\' + c;
    } else {
      re += c;
    }
  }
  return new RegExp('^' + re + '$');
}

function isPacked(relPath, patterns) {
  let included = false;
  for (const raw of patterns) {
    const negate = raw.startsWith('!');
    const glob = negate ? raw.slice(1) : raw;
    if (globToRegExp(glob).test(relPath)) included = !negate;
  }
  return included;
}

const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;

function localImports(absFile) {
  const src = fs.readFileSync(absFile, 'utf8');
  const out = [];
  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2];
    out.push(path.resolve(path.dirname(absFile), spec));
  }
  return out;
}

/** Local files reachable from the packaged entry points (desktop/ only). */
function reachableDesktopFiles() {
  const seen = new Set();
  const queue = [path.join(desktopDir, 'main.js'), path.join(desktopDir, 'preload.js')];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file) || !file.startsWith(desktopDir + path.sep)) continue;
    seen.add(file);
    if (!fs.existsSync(file)) continue;
    for (const dep of localImports(file)) queue.push(dep);
  }
  return [...seen].map((f) => path.relative(desktopDir, f).split(path.sep).join('/')).sort();
}

describe('desktop pack files allowlist', () => {
  it('packs every desktop module reachable from main.js and preload.js', () => {
    const patterns = readPackFilePatterns();
    assert.ok(patterns.length > 0, 'build.files should be an explicit allowlist');
    const files = reachableDesktopFiles();
    assert.ok(files.includes('main.js'));
    assert.ok(files.includes('trayPolicy.js'));
    const missing = files.filter((f) => f.endsWith('.js') && !isPacked(f, patterns));
    assert.deepEqual(missing, []);
  });

  it('keeps the product locale policy reachable through a packed module', () => {
    const patterns = readPackFilePatterns();
    const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
    assert.doesNotMatch(mainSrc, /from '\.\/productLocalePolicy\.js'/);
    assert.ok(isPacked('trayPolicy.js', patterns));
  });

  it('packs T148-K1 menuBarPopover shell files and Retina color PNG assets', () => {
    const patterns = readPackFilePatterns();
    const requiredAssets = [
      'menuBarPopover/popoverWindow.js',
      'menuBarPopover/popoverPreload.js',
      'menuBarPopover/popoverPosition.js',
      'menuBarPopover/popoverState.js',
      'menuBarPopover/popoverCopy.js',
      'menuBarPopover/trayIconLoader.js',
      'menuBarPopover/popover.html',
      'menuBarPopover/popover.css',
      'menuBarPopover/popover.js',
      'menuBarPopover/assets/yin-menubar.png',
      'menuBarPopover/assets/yin-menubar@2x.png',
      'menuBarPopover/assets/yin-popover-avatar.png'
    ];
    for (const rel of requiredAssets) {
      assert.ok(fs.existsSync(path.join(desktopDir, rel)), `missing on disk: ${rel}`);
      assert.ok(isPacked(rel, patterns), `not matched by build.files: ${rel}`);
    }
  });
});
