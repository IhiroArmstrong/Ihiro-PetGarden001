/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 0101V: 9 daytime-only Quiet Space backdrop presets + soft auto night dim.

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  ZEN_SPACE_BACKDROP_DEFAULT_MODE,
  ZEN_SPACE_BACKDROP_MODES,
  ZEN_SPACE_BACKDROP_PRESETS,
  getZenSpaceBackdropNightSrc,
  isZenSpaceBackdropMode,
  resolveZenSpaceBackdropSrcForPeriod,
  sanitizeZenSpaceBackdropSelection
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import {
  resolveZenSpaceAutoNightDim,
  syncZenSpaceNightBackdrop
} from './zenSpaceBackdropDayNight.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ftRoot = path.join(here, '..', '..');
const cssPath = path.join(ftRoot, 'src', 'styles', 'zen-space-backdrop.css');
const slice = JSON.parse(
  readFileSync(path.join(ftRoot, 'src', 'locales', 'slices', 'zen-space-backdrop.json'), 'utf8')
);

const NEW_MODES = [
  'preset-4',
  'preset-5',
  'preset-6',
  'preset-7',
  'preset-8',
  'preset-9',
  'preset-10',
  'preset-11',
  'preset-12'
];
const NIGHT_SRC_MODES = ['preset-tatami', 'preset-1', 'preset-2', 'preset-3'];

const EXPECTED_NAMES = {
  'preset-4': { en: 'Snowpeak Ledge', ja: '雪嶺の石舞台', zh: '雪岭石台' },
  'preset-5': { en: 'Woodland Cabin', ja: '森の木の小屋', zh: '林间木屋' },
  'preset-6': { en: 'Arched Garden Door', ja: 'アーチの庭扉', zh: '拱门庭扉' },
  'preset-7': { en: 'Sunlit Quiet Room', ja: '陽だまりの静室', zh: '日光静室' },
  'preset-8': { en: 'Shuttered Clay Room', ja: '鎧戸の土の部屋', zh: '木窗陶土室' },
  'preset-9': { en: 'Snow Valley Stone', ja: '雪渓の平石', zh: '雪谷平石' },
  'preset-10': { en: 'Hillside Arch Window', ja: '丘を望むアーチ窓', zh: '拱窗远丘' },
  'preset-11': { en: 'Forest Light Deck', ja: '木漏れ日の森舞台', zh: '林间光台' },
  'preset-12': { en: 'Closed Garden Door', ja: '閉じた庭扉', zh: '合扉庭室' }
};

const RELIGIOUS_EN =
  /\b(zen|meditation|meditate|temples?|shrines?|monks?|buddha|buddhist|sacred|prayers?|spiritual|badge)\b/i;

function readWebpSize(buf) {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const fourcc = buf.toString('ascii', 12, 16);
  if (fourcc === 'VP8 ') {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (fourcc === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  return null;
}

test('0101V catalog: 9 new daytime presets follow the existing ones; tatami stays default', () => {
  assert.equal(ZEN_SPACE_BACKDROP_DEFAULT_MODE, 'preset-tatami');
  assert.deepEqual(
    ZEN_SPACE_BACKDROP_PRESETS.map((p) => p.mode),
    [...NIGHT_SRC_MODES, ...NEW_MODES]
  );
  NEW_MODES.forEach((mode, i) => {
    const preset = ZEN_SPACE_BACKDROP_PRESETS.find((p) => p.mode === mode);
    const file = 'backdrop-0101v-0' + (i + 1) + '.webp';
    assert.equal(preset.src, '/images/zen-backdrops/' + file);
    assert.equal(preset.daySrc, preset.src);
    assert.equal(preset.nightSrc, undefined);
    assert.equal(getZenSpaceBackdropNightSrc(mode), null);
    assert.equal(preset.titleKey, 'ZEN_SPACE_BACKDROP_PRESET_' + (i + 4));
    assert.equal(isZenSpaceBackdropMode(mode), true);
    assert.ok(ZEN_SPACE_BACKDROP_MODES.includes(mode));
    assert.equal(sanitizeZenSpaceBackdropSelection({ mode }).mode, mode);
    for (const period of ['morning', 'midday', 'evening', 'night']) {
      assert.equal(resolveZenSpaceBackdropSrcForPeriod(mode, period), preset.src);
    }
  });
  for (const mode of NIGHT_SRC_MODES) {
    assert.ok(getZenSpaceBackdropNightSrc(mode), mode + ' keeps its dedicated night image');
  }
});

test('0101V assets: 9 new backdrops are 1344x756 WebP like the tatami default', () => {
  const tatami = readWebpSize(
    readFileSync(path.join(ftRoot, 'public', 'images', 'zen-backdrops', 'tatami-room.webp'))
  );
  assert.deepEqual(tatami, { width: 1344, height: 756 });
  for (let i = 1; i <= 9; i++) {
    const file = path.join(ftRoot, 'public', 'images', 'zen-backdrops', 'backdrop-0101v-0' + i + '.webp');
    assert.ok(existsSync(file), file);
    assert.deepEqual(readWebpSize(readFileSync(file)), tatami, file);
  }
});

test('0101V names: EN / JA / ZH labels exist and English stays non-religious', () => {
  for (const mode of NEW_MODES) {
    const preset = ZEN_SPACE_BACKDROP_PRESETS.find((p) => p.mode === mode);
    for (const lang of ['en', 'ja', 'zh']) {
      const value = slice[lang][preset.titleKey];
      assert.equal(typeof value, 'string', lang + ' ' + preset.titleKey);
      assert.ok(value.trim().length > 0);
      assert.equal(value, EXPECTED_NAMES[mode][lang]);
    }
    assert.doesNotMatch(slice.en[preset.titleKey], RELIGIOUS_EN);
  }
  const enNames = NEW_MODES.map((m) => EXPECTED_NAMES[m].en);
  assert.equal(new Set(enNames).size, enNames.length);
});

test('auto night dim: daytime-only presets dim at evening/night only with Follow daylight on', () => {
  for (const mode of NEW_MODES) {
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'morning', followDaylight: 'true' }), null);
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'midday', followDaylight: 'true' }), null);
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'evening', followDaylight: 'true' }), 'evening');
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'night', followDaylight: 'true' }), 'night');
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'evening', followDaylight: 'false' }), null);
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'night', followDaylight: 'false' }), null);
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'night', followDaylight: false }), null);
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: undefined, followDaylight: 'true' }), null);
  }
});

test('auto night dim: presets with a dedicated nightSrc, custom uploads and unknown modes never dim', () => {
  for (const mode of NIGHT_SRC_MODES) {
    for (const period of ['morning', 'midday', 'evening', 'night']) {
      assert.equal(resolveZenSpaceAutoNightDim({ mode, period, followDaylight: 'true' }), null, mode);
    }
  }
  for (const mode of ['custom', 'preset-99', '', undefined, null, 7]) {
    assert.equal(resolveZenSpaceAutoNightDim({ mode, period: 'night', followDaylight: 'true' }), null);
  }
});

// ---- tiny DOM fake (attribute sync only) ----
function fakeRoot(attrs) {
  const night = {
    attrs: {},
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    getAttribute(k) {
      return k in this.attrs ? this.attrs[k] : null;
    },
    removeAttribute(k) {
      delete this.attrs[k];
    }
  };
  const root = {
    attrs: { ...attrs },
    ownerDocument: { createElement: () => ({ ...night, attrs: {} }) },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    getAttribute(k) {
      return k in this.attrs ? this.attrs[k] : null;
    },
    removeAttribute(k) {
      delete this.attrs[k];
    },
    querySelector: () => night
  };
  return root;
}

test('auto night dim wiring: attribute follows mode, period and Follow daylight changes', () => {
  const root = fakeRoot({
    'data-mode': 'preset-4',
    'data-circadian-period': 'midday',
    'data-follow-daylight': 'true'
  });
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), null);
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');

  root.setAttribute('data-circadian-period', 'evening');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), 'evening');
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');

  root.setAttribute('data-circadian-period', 'night');
  root.setAttribute('data-mode', 'preset-12');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), 'night');

  root.setAttribute('data-follow-daylight', 'false');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), null);

  root.setAttribute('data-follow-daylight', 'true');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), 'night');

  // Switching to a preset with its own night image hands over to the night overlay.
  root.setAttribute('data-mode', 'preset-tatami');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), null);
  assert.equal(root.getAttribute('data-night-backdrop'), 'true');

  root.setAttribute('data-mode', 'preset-9');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), 'night');
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');

  root.setAttribute('data-mode', 'custom');
  syncZenSpaceNightBackdrop(root);
  assert.equal(root.getAttribute('data-auto-night-dim'), null);
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');
});

test('auto night dim CSS: warm soft filter, custom and follow-off guards, 4-column picker grid', () => {
  const css = readFileSync(cssPath, 'utf8');
  assert.match(css, /\[data-auto-night-dim='evening'\][^{]*\.ft-zen-space-backdrop__image\s*\{[^}]*brightness\(0\.86\) sepia/);
  assert.match(css, /\[data-auto-night-dim='night'\][^{]*\.ft-zen-space-backdrop__image\s*\{[^}]*brightness\(0\.7\) sepia/);
  assert.match(css, /\[data-auto-night-dim='evening'\]:not\(\[data-mode='custom'\]\):not\(\[data-follow-daylight='false'\]\)/);
  assert.match(css, /\[data-auto-night-dim='night'\]:not\(\[data-mode='custom'\]\):not\(\[data-follow-daylight='false'\]\)/);
  assert.match(
    css,
    /\.ft-zen-space-picker__presets\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\)/
  );
});
