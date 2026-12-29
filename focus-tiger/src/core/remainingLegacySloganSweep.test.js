/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Anti-regression: retired brand slogans must not remain in runtime source
// under focus-tiger/src, apart from the frozen base locale drafts, the legacy
// remap table that recognises old seal text, and test fixtures.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { getDefaultBrandYinWaySeal } from './brandYinWaySeal.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(here, '..');

const LEGACY_SLOGAN_RE =
  /Walking the Yin Way|寅の道を歩む|體驗寅之道|寅之道を歩む/i;

/** Frozen base drafts are overridden by slices / legacy remap at read time. */
const FROZEN_BASE = new Set([
  path.join(srcRoot, 'locales/en.json'),
  path.join(srcRoot, 'locales/zh.json'),
  path.join(srcRoot, 'locales/ja.json')
]);

/** Recognises legacy seal strings so callers still receive the current seal. */
const LEGACY_REMAP = path.join(srcRoot, 'core/brandYinWaySeal.js');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      walk(full, out);
    } else if (/\.(js|mjs|json|html|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('remaining legacy slogan sweep', () => {
  it('runtime source has no retired Yin Way slogan outside frozen drafts and the remap table', () => {
    const hits = [];
    for (const file of walk(srcRoot)) {
      if (file.endsWith('.test.js')) continue;
      if (FROZEN_BASE.has(file)) continue;
      if (file === LEGACY_REMAP) continue;
      if (file === fileURLToPath(import.meta.url)) continue;
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (LEGACY_SLOGAN_RE.test(line)) {
          hits.push(path.relative(srcRoot, file) + ':' + (i + 1) + ': ' + line.trim());
        }
      });
    }
    assert.deepEqual(hits, []);
  });

  it('current seal defaults are the approved replacement copy', () => {
    assert.equal(getDefaultBrandYinWaySeal('en'), 'Quiet moments worth keeping. · Samatia');
    assert.equal(getDefaultBrandYinWaySeal('ja'), '心に残したい、静かなひととき。 · Samatia');
    assert.equal(getDefaultBrandYinWaySeal('zh'), '留住值得珍藏的安静时光。 · Samatia');
  });

  it('mustard seal and daily quote renderers no longer hardcode the retired seal', () => {
    for (const rel of ['core/saveMustardSeedSealImage.js', 'core/dailyZenQuote.js']) {
      const text = fs.readFileSync(path.join(srcRoot, rel), 'utf8');
      assert.doesNotMatch(text, LEGACY_SLOGAN_RE, rel);
      assert.match(text, /getDefaultBrandYinWaySeal/, rel);
    }
  });
});
