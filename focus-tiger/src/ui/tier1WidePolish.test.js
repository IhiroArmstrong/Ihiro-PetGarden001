/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(__dirname, rel), 'utf8');

test('ja growth goals copy uses 練習したいこと (no 練び typo)', () => {
  const slice = JSON.parse(read('../locales/slices/growth-state.json'));
  assert.equal(slice.ja.GROWTH_STATE_GOALS_TITLE, '練習したいこと');
  assert.equal(slice.ja.GROWTH_STATE_GOALS_INPUT_PLACEHOLDER, '練習したいことを短く');
  assert.doesNotMatch(JSON.stringify(slice), /練び/);
});

test('en goals input placeholder is short enough for the wide left column', () => {
  const slice = JSON.parse(read('../locales/slices/growth-state.json'));
  assert.equal(slice.en.GROWTH_STATE_GOALS_INPUT_PLACEHOLDER, 'A short practice goal');
});

test('wide home reveals the goals consent hint inside the Where scroll viewport', () => {
  const src = read('./homeLayoutV2DesignFreezeSkeleton.js');
  assert.match(src, /function bindGoalsConsentHintReveal\(\)/);
  assert.match(src, /bindGoalsConsentHintReveal\(\);/);
  assert.match(src, /growth-state-goals-consent-hint/);
  assert.match(src, /ft-home-v2-desktop/);
});

test('FiveMomentsCompass registers an Escape layer while open and releases it on close/destroy', () => {
  const src = read('./FiveMomentsCompassUI.js');
  assert.match(
    src,
    /import\s*\{[^}]*pushOverlayEscapeLayer[^}]*\}\s*from\s*['"]\.\.\/core\/overlayEscapeStack\.js['"]/
  );
  assert.match(src, /pushOverlayEscapeLayer\(\{\s*id: 'five-moments-compass'/);
  const pops = src.match(/this\._popEscapeLayer\?\.\(\)/g) || [];
  assert.ok(pops.length >= 3, 'pop on open-replace, close and destroy');
});
