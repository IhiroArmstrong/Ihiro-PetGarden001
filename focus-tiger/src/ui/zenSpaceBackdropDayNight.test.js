/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T157-K2: day / night zen room backdrops + circadian crossfade.

import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  ZEN_SPACE_BACKDROP_PRESETS,
  getZenSpaceBackdropDaySrc,
  getZenSpaceBackdropNightSrc,
  resolveZenSpaceBackdropPhase,
  resolveZenSpaceBackdropSrcForPeriod
} from '../core/zenSpaceBackdrop/zenSpaceBackdropCatalog.js';
import {
  ensureZenSpaceNightLayer,
  shouldShowZenSpaceNightBackdrop,
  syncZenSpaceNightBackdrop,
  wireZenSpaceDayNightBackdrop
} from './zenSpaceBackdropDayNight.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ftRoot = path.join(here, '..', '..');
const cssPath = path.join(here, '..', 'styles', 'zen-space-backdrop.css');

/** Minimal WebP header reader: returns { width, height } or null. */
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

test('T157-K2 catalog: presets keep legacy src as the day path and add nightSrc', () => {
  assert.equal(ZEN_SPACE_BACKDROP_PRESETS.length, 13);
  assert.equal(ZEN_SPACE_BACKDROP_PRESETS[0].mode, 'preset-tatami');
  const rooms = ZEN_SPACE_BACKDROP_PRESETS.filter((p) => ['preset-1', 'preset-2', 'preset-3'].includes(p.mode));
  assert.equal(rooms.length, 3);
  rooms.forEach((p, i) => {
    const n = i + 1;
    assert.equal(p.src, '/images/zen-backdrops/zen-room-' + n + '.webp');
    assert.equal(p.daySrc, p.src);
    assert.equal(p.nightSrc, '/images/zen-backdrops/zen-room-' + n + '-night.webp');
    assert.equal(getZenSpaceBackdropDaySrc(p.mode), p.src);
    assert.equal(getZenSpaceBackdropNightSrc(p.mode), p.nightSrc);
  });
  assert.equal(getZenSpaceBackdropNightSrc('custom'), null);
  assert.equal(getZenSpaceBackdropDaySrc('custom'), null);
});

test('T157-K2 catalog: period -> day/night path resolution with fallbacks', () => {
  assert.equal(resolveZenSpaceBackdropPhase('morning'), 'day');
  assert.equal(resolveZenSpaceBackdropPhase('midday'), 'day');
  assert.equal(resolveZenSpaceBackdropPhase('evening'), 'night');
  assert.equal(resolveZenSpaceBackdropPhase('night'), 'night');
  for (const unknown of [undefined, null, '', 'dusk', 3, {}]) {
    assert.equal(resolveZenSpaceBackdropPhase(unknown), 'day');
  }
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('preset-2', 'morning'), '/images/zen-backdrops/zen-room-2.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('preset-2', 'midday'), '/images/zen-backdrops/zen-room-2.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('preset-2', 'evening'), '/images/zen-backdrops/zen-room-2-night.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('preset-3', 'night'), '/images/zen-backdrops/zen-room-3-night.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('preset-1', undefined), '/images/zen-backdrops/zen-room-1.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('nope', 'night'), '/images/zen-backdrops/tatami-room-night.webp');
  assert.equal(resolveZenSpaceBackdropSrcForPeriod('custom', 'midday'), '/images/zen-backdrops/tatami-room.webp');
});

test('T157-K2 assets: all 6 day/night backdrops exist as 1280x720 WebP within budget', () => {
  let total = 0;
  for (const n of [1, 2, 3]) {
    for (const suffix of ['', '-night']) {
      const file = path.join(ftRoot, 'public', 'images', 'zen-backdrops', 'zen-room-' + n + suffix + '.webp');
      assert.ok(existsSync(file), file);
      const buf = readFileSync(file);
      assert.deepEqual(readWebpSize(buf), { width: 1280, height: 720 }, file);
      const size = statSync(file).size;
      assert.ok(size <= 90 * 1024, file + ' too large: ' + size);
      total += size;
    }
  }
  assert.ok(total <= 520 * 1024, 'total ' + total);
});

// ---- tiny DOM fake ----
class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentElement = null;
    this.attrs = {};
    this.className = '';
    this.id = '';
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  removeAttribute(k) {
    delete this.attrs[k];
  }
  appendChild(c) {
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  insertBefore(node, ref) {
    const i = ref ? this.children.indexOf(ref) : -1;
    node.parentElement = this;
    if (i < 0) this.children.push(node);
    else this.children.splice(i, 0, node);
    return node;
  }
  _all() {
    return this.children.flatMap((c) => [c, ...c._all()]);
  }
  _matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    return false;
  }
  querySelector(sel) {
    return this._all().find((c) => c._matches(sel)) ?? null;
  }
}

function setup(attrs = {}) {
  const doc = {
    createElement: (tag) => new El(tag, doc),
    getElementById: (id) => (root.id === id ? root : null)
  };
  const root = new El('div', doc);
  root.setAttribute('id', 'ft-zen-space-backdrop');
  const img = new El('img', doc);
  img.className = 'ft-zen-space-backdrop__image';
  img.setAttribute('src', '/images/zen-backdrops/zen-room-1.webp');
  const daylight = new El('div', doc);
  daylight.className = 'ft-zen-space-backdrop__daylight';
  for (const p of ['morning', 'midday', 'evening', 'night']) {
    const tone = new El('div', doc);
    tone.className = 'ft-zen-space-backdrop__daylight-tone ft-zen-space-backdrop__daylight-tone--' + p;
    daylight.appendChild(tone);
  }
  const veil = new El('div', doc);
  veil.className = 'ft-zen-space-backdrop__veil';
  root.appendChild(img);
  root.appendChild(daylight);
  root.appendChild(veil);
  const base = { 'data-mode': 'preset-1', 'data-circadian-period': 'midday', 'data-follow-daylight': 'true' };
  for (const [k, v] of Object.entries({ ...base, ...attrs })) root.setAttribute(k, v);
  return { doc, root, img, daylight };
}

function fakeObserverClass() {
  const instances = [];
  class FO {
    constructor(cb) {
      this.cb = cb;
      this.options = null;
      this.disconnected = false;
      instances.push(this);
    }
    observe(target, options) {
      this.target = target;
      this.options = options;
    }
    disconnect() {
      this.disconnected = true;
    }
    fire() {
      this.cb([], this);
    }
  }
  return { FO, instances };
}

test('T157-K2 decision: night only for presets at evening/night with follow daylight on', () => {
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-1', period: 'morning', followDaylight: 'true' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-1', period: 'midday', followDaylight: 'true' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-2', period: 'evening', followDaylight: 'true' }), true);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-3', period: 'night', followDaylight: 'true' }), true);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-3', period: 'night', followDaylight: 'false' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'custom', period: 'night', followDaylight: 'true' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: undefined, period: 'night' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-1', period: undefined }), false);
});

test('T157-K2 layer: night overlay sits inside the daylight layer, root child order unchanged', () => {
  const { doc, root, daylight } = setup();
  const night = ensureZenSpaceNightLayer(doc, root);
  assert.equal(night.className, 'ft-zen-space-backdrop__night');
  assert.equal(night.parentElement, daylight);
  assert.equal(daylight.children[0], night);
  assert.deepEqual(
    root.children.map((c) => c.className),
    ['ft-zen-space-backdrop__image', 'ft-zen-space-backdrop__daylight', 'ft-zen-space-backdrop__veil']
  );
  assert.equal(ensureZenSpaceNightLayer(doc, root), night);
  assert.equal(root._all().filter((c) => c.className === 'ft-zen-space-backdrop__night').length, 1);
});

test('T157-K2 wiring: follows data-circadian-period changes and preset switches', () => {
  const { doc, root, img } = setup();
  const { FO, instances } = fakeObserverClass();
  const wired = wireZenSpaceDayNightBackdrop({ doc, MutationObserverCtor: FO });
  assert.ok(wired);
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');
  assert.equal(instances.length, 1);
  assert.deepEqual(instances[0].options.attributeFilter, [
    'data-circadian-period',
    'data-follow-daylight',
    'data-mode'
  ]);
  const night = root.querySelector('.ft-zen-space-backdrop__night');
  assert.equal(night.getAttribute('src'), '/images/zen-backdrops/zen-room-1-night.webp');

  root.setAttribute('data-circadian-period', 'evening');
  instances[0].fire();
  assert.equal(root.getAttribute('data-night-backdrop'), 'true');

  root.setAttribute('data-mode', 'preset-3');
  instances[0].fire();
  assert.equal(night.getAttribute('src'), '/images/zen-backdrops/zen-room-3-night.webp');
  assert.equal(root.getAttribute('data-night-backdrop'), 'true');

  root.setAttribute('data-circadian-period', 'night');
  instances[0].fire();
  assert.equal(root.getAttribute('data-night-backdrop'), 'true');

  root.setAttribute('data-circadian-period', 'morning');
  instances[0].fire();
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');

  // Base day image is never rewritten by the night wiring.
  assert.equal(img.getAttribute('src'), '/images/zen-backdrops/zen-room-1.webp');

  wired.disconnect();
  assert.equal(instances[0].disconnected, true);
});

test('T157-K2 wiring: custom upload is never overridden by the night preset', () => {
  const { doc, root, img } = setup({ 'data-mode': 'custom', 'data-circadian-period': 'night' });
  img.setAttribute('src', 'blob:custom-1');
  const { FO, instances } = fakeObserverClass();
  wireZenSpaceDayNightBackdrop({ doc, MutationObserverCtor: FO });
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');
  const night = root.querySelector('.ft-zen-space-backdrop__night');
  assert.equal(night.getAttribute('src'), null);

  // Switching back to a preset at night restores the night overlay.
  root.setAttribute('data-mode', 'preset-2');
  instances[0].fire();
  assert.equal(root.getAttribute('data-night-backdrop'), 'true');
  assert.equal(night.getAttribute('src'), '/images/zen-backdrops/zen-room-2-night.webp');

  root.setAttribute('data-mode', 'custom');
  instances[0].fire();
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');
  assert.equal(img.getAttribute('src'), 'blob:custom-1');
});

test('T157-K2 wiring: Follow daylight OFF keeps the daytime backdrop; missing observer still syncs once', () => {
  const { doc, root } = setup({ 'data-circadian-period': 'night', 'data-follow-daylight': 'false' });
  const wired = wireZenSpaceDayNightBackdrop({ doc, MutationObserverCtor: null });
  assert.ok(wired);
  assert.equal(root.getAttribute('data-night-backdrop'), 'false');
  root.setAttribute('data-follow-daylight', 'true');
  assert.equal(syncZenSpaceNightBackdrop(root), true);
  assert.equal(wireZenSpaceDayNightBackdrop({ doc: { getElementById: () => null } }), null);
});

test('T157-K2 CSS: night overlay opacity crossfade, reduced motion, custom and follow-off guards', () => {
  const css = readFileSync(cssPath, 'utf8');
  assert.match(css, /\.ft-zen-space-backdrop__night\s*\{[^}]*position:\s*absolute/);
  assert.match(css, /\.ft-zen-space-backdrop__night\s*\{[^}]*opacity:\s*0;[^}]*transition:\s*opacity 2s ease/);
  assert.match(css, /\[data-night-backdrop='true'\] \.ft-zen-space-backdrop__night\s*\{[^}]*opacity:\s*1/);
  assert.match(css, /\[data-mode='custom'\] \.ft-zen-space-backdrop__night/);
  assert.match(css, /\[data-follow-daylight='false'\] \.ft-zen-space-backdrop__night/);
  const idx = css.indexOf('.ft-zen-space-backdrop__night');
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)', idx));
  assert.match(reduced, /\.ft-zen-space-backdrop__night\s*\{[^}]*transition:\s*none !important/);
  // No new fixed layer.
  const tail = css.slice(idx);
  assert.doesNotMatch(tail, /position:\s*fixed/);
});

test('T157-K2 bootstrap wires the day/night crossfade after mounting the backdrop', () => {
  const boot = readFileSync(path.join(here, 'zenSpaceBackdropBootstrap.js'), 'utf8');
  assert.match(boot, /wireZenSpaceDayNightBackdrop/);
  assert.ok(boot.indexOf('mountZenSpaceBackdrop()') < boot.indexOf('wireZenSpaceDayNightBackdrop()'));
});

test('tatami default uses the night overlay at evening and night when follow daylight is on', () => {
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-tatami', period: 'midday', followDaylight: 'true' }), false);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-tatami', period: 'evening', followDaylight: 'true' }), true);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-tatami', period: 'night', followDaylight: 'true' }), true);
  assert.equal(shouldShowZenSpaceNightBackdrop({ mode: 'preset-tatami', period: 'night', followDaylight: 'false' }), false);
});
