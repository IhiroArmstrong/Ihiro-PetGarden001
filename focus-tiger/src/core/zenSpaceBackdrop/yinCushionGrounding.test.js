/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX,
  YIN_CUSTOM_GROUND_OFFSET_MAX_PX,
  YIN_CUSTOM_GROUND_OFFSET_MIN_PX,
  YIN_GROUND_BASELINE_Y_PX,
  YIN_PRESET_GROUND_OFFSET_MAX_PX,
  YIN_PRESET_GROUND_OFFSET_MIN_PX,
  ZEN_SPACE_BACKDROP_PRESETS,
  ZEN_SPACE_BACKDROP_STORAGE_KEY,
  clampYinCustomGroundOffset,
  resolveYinGroundOffsetY
} from './zenSpaceBackdropCatalog.js';
import {
  readCustomGroundOffset,
  selectZenSpaceBackdropPreset,
  writeCustomGroundOffset
} from './zenSpaceBackdropStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ftRoot = path.join(here, '..', '..', '..');

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const EXPECTED = {
  'preset-tatami': 4,
  'preset-1': 0,
  'preset-2': -6,
  'preset-3': -4,
  'preset-4': 2,
  'preset-5': 0,
  'preset-6': -6,
  'preset-7': 0,
  'preset-8': -4,
  'preset-9': -8,
  'preset-10': 0,
  'preset-11': 2,
  'preset-12': -4
};

test('all 13 system presets carry a bounded groundOffsetY', () => {
  assert.equal(ZEN_SPACE_BACKDROP_PRESETS.length, 13);
  assert.equal(YIN_GROUND_BASELINE_Y_PX, 40);
  for (const preset of ZEN_SPACE_BACKDROP_PRESETS) {
    assert.equal(typeof preset.groundOffsetY, 'number', preset.mode);
    assert.equal(preset.groundOffsetY, EXPECTED[preset.mode], preset.mode);
    assert.ok(preset.groundOffsetY >= YIN_PRESET_GROUND_OFFSET_MIN_PX);
    assert.ok(preset.groundOffsetY <= YIN_PRESET_GROUND_OFFSET_MAX_PX);
    assert.equal(resolveYinGroundOffsetY(preset.mode), preset.groundOffsetY);
  }
});

test('custom grounding uses the clamped user offset and defaults to 0', () => {
  assert.equal(resolveYinGroundOffsetY('custom'), 0);
  assert.equal(resolveYinGroundOffsetY('custom', 8), 8);
  assert.equal(resolveYinGroundOffsetY('custom', 20), YIN_CUSTOM_GROUND_OFFSET_MAX_PX);
  assert.equal(resolveYinGroundOffsetY('custom', -80), YIN_CUSTOM_GROUND_OFFSET_MIN_PX);
  assert.equal(clampYinCustomGroundOffset('nope'), YIN_CUSTOM_GROUND_OFFSET_DEFAULT_PX);
  assert.equal(YIN_CUSTOM_GROUND_OFFSET_MAX_PX, 8);
  assert.equal(resolveYinGroundOffsetY('unknown-mode'), EXPECTED['preset-tatami']);
});

test('custom ground offset persists inside the backdrop record and survives a preset switch', () => {
  const storage = memoryStorage();
  const written = writeCustomGroundOffset(6, storage);
  assert.equal(written.ok, true);
  assert.equal(written.customGroundOffsetY, 6);
  assert.equal(readCustomGroundOffset(storage), 6);
  const stored = JSON.parse(storage.getItem(ZEN_SPACE_BACKDROP_STORAGE_KEY));
  assert.equal(stored.customGroundOffsetY, 6);

  selectZenSpaceBackdropPreset('preset-4', { storage });
  assert.equal(readCustomGroundOffset(storage), 6);

  const clamped = writeCustomGroundOffset(40, storage);
  assert.equal(clamped.customGroundOffsetY, 8);

  const reset = writeCustomGroundOffset(0, storage);
  assert.equal(reset.customGroundOffsetY, 0);
  assert.equal(readCustomGroundOffset(storage), 0);
  const after = JSON.parse(storage.getItem(ZEN_SPACE_BACKDROP_STORAGE_KEY));
  assert.equal('customGroundOffsetY' in after, false);
});

test('desktop home CSS lowers the stage and draws a dual-layer day/night contact shadow', () => {
  const css = readFileSync(path.join(ftRoot, 'src/styles/zen-space-backdrop.css'), 'utf8');
  assert.match(css, /--ft-yin-ground-baseline-y:\s*40px/);
  assert.match(css, /--ft-yin-ground-offset-y:\s*0px/);
  assert.match(
    css,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop #sprite-stage \{[\s\S]*?translateY\(\s*calc\(var\(--ft-yin-ground-baseline-y/
  );
  assert.match(css, /#sprite-stage::before/);
  const shadow = css.slice(css.indexOf('#sprite-stage::before'));
  assert.equal((shadow.match(/radial-gradient\(/g) || []).length >= 2, true);
  assert.match(css, /data-yin-zen-period='evening'/);
  assert.match(css, /data-yin-zen-period='night'/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /#sprite-stage img[^{]*\{[^}]*z-index/);
});

test('grounding slider is wired only for custom mode and syncs the CSS variable', () => {
  const picker = readFileSync(path.join(ftRoot, 'src/ui/ZenSpaceBackdropPickerUI.js'), 'utf8');
  assert.match(picker, /ft-zen-space-ground-row/);
  assert.match(picker, /ft-zen-space-ground-slider/);
  assert.match(picker, /ft-zen-space-ground-reset/);
  assert.match(picker, /groundRow\.hidden = !customActive/);
  assert.match(picker, /writeCustomGroundOffset/);
  const ui = readFileSync(path.join(ftRoot, 'src/ui/ZenSpaceBackdropUI.js'), 'utf8');
  assert.match(ui, /--ft-yin-ground-offset-y/);
  assert.match(ui, /syncGroundOffset/);
});

test('ground height copy exists in EN, JA and ZH and stays non-religious', () => {
  const slice = JSON.parse(
    readFileSync(path.join(ftRoot, 'src/locales/slices/zen-space-backdrop.json'), 'utf8')
  );
  for (const locale of ['en', 'ja', 'zh']) {
    assert.equal(typeof slice[locale].ZEN_SPACE_BACKDROP_GROUND_HEIGHT, 'string');
    assert.equal(typeof slice[locale].ZEN_SPACE_BACKDROP_GROUND_RESET, 'string');
    assert.ok(slice[locale].ZEN_SPACE_BACKDROP_GROUND_HEIGHT.length > 0);
    assert.ok(slice[locale].ZEN_SPACE_BACKDROP_GROUND_RESET.length > 0);
  }
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_GROUND_HEIGHT, 'Ground height');
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_GROUND_RESET, 'Reset');
  assert.doesNotMatch(slice.en.ZEN_SPACE_BACKDROP_GROUND_HEIGHT, /badge|zen buddh|religio/i);
});
