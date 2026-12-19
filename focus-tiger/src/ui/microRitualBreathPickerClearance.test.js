/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MICRO_RITUAL_CLEARANCE_STYLE_ID,
  microRitualBreathPickerClearanceCss
} from './MicroRitualUI.js';
import { Z } from './zIndexLayers.js';

const src = readFileSync(new URL('./MicroRitualUI.js', import.meta.url), 'utf8');

test('768 tablet breath card lifts #ui-overlay above the v2 side columns only while mounted', () => {
  const css = microRitualBreathPickerClearanceCss();
  const m = css.match(
    /body\.ft-home-layout-v2\.ft-home-v2-tablet:has\(#micro-ritual\) #ui-overlay \{\s*z-index: (\d+);/
  );
  assert.ok(m, 'tablet-scoped :has(#micro-ritual) overlay lift rule');
  assert.equal(Number(m[1]), Z.PANEL);
  // Above the v2 side columns (CLUSTER 12).
  assert.ok(Number(m[1]) > Z.CLUSTER);
  // Scoped to the tablet band: phone and desktop rules are not emitted.
  assert.doesNotMatch(css, /ft-home-v2-phone/);
  assert.doesNotMatch(css, /ft-home-v2-desktop/);
  assert.equal(
    MICRO_RITUAL_CLEARANCE_STYLE_ID,
    'micro-ritual-breath-picker-clearance-styles'
  );
});

test('clearance stylesheet is injected once when the breath card root is created', () => {
  assert.match(src, /function ensureMicroRitualClearanceStyles\(\)/);
  assert.match(
    src,
    /document\.getElementById\(MICRO_RITUAL_CLEARANCE_STYLE_ID\)\) return;/
  );
  const ensureRoot = src.slice(src.indexOf('_ensureRoot() {'));
  assert.match(
    ensureRoot.slice(0, 400),
    /ensureMicroRitualClearanceStyles\(\);[\s\S]*this\.root\.id = 'micro-ritual';/
  );
});

test('breath card keeps safe width / height and clears the 48px top bar on every band', () => {
  const panel = src.slice(src.indexOf('const PANEL_CSS = ['), src.indexOf('const QUIET_BTN_CSS'));
  assert.match(panel, /'box-sizing:border-box'/);
  assert.match(panel, /'width:min\(420px,calc\(100vw - 48px\)\)'/);
  assert.match(panel, /'max-width:calc\(100vw - 48px\)'/);
  assert.match(panel, /'max-height:calc\(100dvh - 48px - 24px - env\(safe-area-inset-bottom, 0px\)\)'/);
  assert.match(panel, /'bottom:96px'/);
  assert.ok(panel.includes('z-index:' + '$' + '{Z.PANEL}'));
});

test('MicroRitualUI has no bare numeric z-index literal', () => {
  assert.doesNotMatch(src, /z-index\s*:\s*-?\d/);
  assert.doesNotMatch(src, /zIndex\s*[:=]\s*['"]?-?\d/);
  const css = microRitualBreathPickerClearanceCss();
  const values = [...css.matchAll(/z-index:\s*([^;]+);/g)].map((x) => x[1].trim());
  assert.ok(values.length > 0);
  for (const v of values) {
    assert.ok(Object.values(Z).includes(Number(v)), 'registered token value ' + v);
  }
});

test('breath card root is removed from the DOM on leave / hide / dispose so :has() releases the lift', () => {
  assert.match(src, /_teardown\(\) \{\s*this\.root\?\.remove\(\);\s*this\.root = null;/);
  const leave = src.slice(src.indexOf('leave() {'), src.indexOf('hide() {'));
  assert.match(leave, /this\._teardown\(\);/);
  const dispose = src.slice(src.indexOf('dispose() {'));
  assert.match(dispose.slice(0, 300), /this\._teardown\(\);/);
});
