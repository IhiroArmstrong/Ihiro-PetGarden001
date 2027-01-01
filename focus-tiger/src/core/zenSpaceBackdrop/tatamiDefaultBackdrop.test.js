/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Default tatami day/night Quiet Space backdrops + floor-edge object-position.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  ZEN_SPACE_BACKDROP_DEFAULT_MODE,
  ZEN_SPACE_BACKDROP_PRESETS,
  ZEN_SPACE_BACKDROP_TATAMI_MODE,
  getZenSpaceBackdropDaySrc,
  getZenSpaceBackdropNightSrc,
  resolveZenSpaceBackdropSrcForPeriod
} from './zenSpaceBackdropCatalog.js';
import {
  readZenSpaceBackdropSelection,
  resolveZenSpaceBackdropSource,
  restoreDefaultBackdrop,
  selectZenSpaceBackdropPreset
} from './zenSpaceBackdropStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ftRoot = path.join(here, '..', '..', '..');

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    }
  };
}

function readWebpSize(buf) {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const fourcc = buf.toString('ascii', 12, 16);
  if (fourcc === 'VP8 ') {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  return null;
}

test('tatami room is the system default and keeps the three earlier presets selectable', () => {
  assert.equal(ZEN_SPACE_BACKDROP_TATAMI_MODE, 'preset-tatami');
  assert.equal(ZEN_SPACE_BACKDROP_DEFAULT_MODE, 'preset-tatami');
  assert.deepEqual(
    ZEN_SPACE_BACKDROP_PRESETS.map((p) => p.mode),
    [
      'preset-tatami',
      'preset-1',
      'preset-2',
      'preset-3',
      'preset-4',
      'preset-5',
      'preset-6',
      'preset-7',
      'preset-8',
      'preset-9',
      'preset-10',
      'preset-11',
      'preset-12'
    ]
  );
  const storage = memoryStorage();
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
});

test('default tatami switches from the daytime room to the nighttime room', () => {
  assert.equal(getZenSpaceBackdropDaySrc('preset-tatami'), '/images/zen-backdrops/tatami-room.webp');
  assert.equal(getZenSpaceBackdropNightSrc('preset-tatami'), '/images/zen-backdrops/tatami-room-night.webp');
  assert.equal(
    resolveZenSpaceBackdropSrcForPeriod('preset-tatami', 'morning'),
    '/images/zen-backdrops/tatami-room.webp'
  );
  assert.equal(
    resolveZenSpaceBackdropSrcForPeriod('preset-tatami', 'midday'),
    '/images/zen-backdrops/tatami-room.webp'
  );
  assert.equal(
    resolveZenSpaceBackdropSrcForPeriod('preset-tatami', 'evening'),
    '/images/zen-backdrops/tatami-room-night.webp'
  );
  assert.equal(
    resolveZenSpaceBackdropSrcForPeriod('preset-tatami', 'night'),
    '/images/zen-backdrops/tatami-room-night.webp'
  );
});

test('picker can leave the tatami default and restore it', async () => {
  const storage = memoryStorage();
  const picked = selectZenSpaceBackdropPreset('preset-2', { storage });
  assert.equal(picked.ok, true);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-2');
  const restored = await restoreDefaultBackdrop({ storage, indexedDB: null });
  assert.equal(restored.ok, true);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
  const src = await resolveZenSpaceBackdropSource({ storage, indexedDB: null });
  assert.equal(src.mode, 'preset-tatami');
  assert.equal(src.src, '/images/zen-backdrops/tatami-room.webp');
  const again = selectZenSpaceBackdropPreset('preset-tatami', { storage });
  assert.equal(again.ok, true);
  assert.equal(readZenSpaceBackdropSelection(storage).mode, 'preset-tatami');
});

test('tatami day/night assets are 1344x756 WebP within the preset size budget', () => {
  for (const name of ['tatami-room.webp', 'tatami-room-night.webp']) {
    const file = path.join(ftRoot, 'public', 'images', 'zen-backdrops', name);
    assert.ok(existsSync(file), file);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('latin1'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('latin1'), 'WEBP');
    assert.deepEqual(readWebpSize(buf), { width: 1344, height: 756 }, file);
    const size = statSync(file).size;
    assert.ok(size > 20 * 1024, file + ' unexpectedly small: ' + size);
    assert.ok(size <= 90 * 1024, file + ' too large: ' + size);
  }
});

test('tatami backdrop pins object-position to the floor edge without changing other presets', () => {
  const css = readFileSync(path.join(ftRoot, 'src', 'styles', 'zen-space-backdrop.css'), 'utf8');
  assert.match(
    css,
    /#ft-zen-space-backdrop\[data-mode='preset-tatami'\] \.ft-zen-space-backdrop__image,[\s\S]*?object-position:\s*50% 100%/
  );
  assert.match(css, /object-position:\s*50% 62%/);
});

test('tatami preset label exists in EN / ZH / JA and stays non-religious', () => {
  const slice = JSON.parse(
    readFileSync(path.join(ftRoot, 'src', 'locales', 'slices', 'zen-space-backdrop.json'), 'utf8')
  );
  assert.equal(slice.en.ZEN_SPACE_BACKDROP_PRESET_TATAMI, 'Tatami Room');
  assert.equal(slice.zh.ZEN_SPACE_BACKDROP_PRESET_TATAMI, '和室榻榻米');
  assert.equal(slice.ja.ZEN_SPACE_BACKDROP_PRESET_TATAMI, '畳の和室');
  assert.doesNotMatch(slice.en.ZEN_SPACE_BACKDROP_PRESET_TATAMI, /badge|temple|buddha|zen master/i);
});
