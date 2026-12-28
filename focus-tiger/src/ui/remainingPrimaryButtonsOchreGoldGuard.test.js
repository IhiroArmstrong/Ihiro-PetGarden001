/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guard: the remaining panel primary buttons that still used the legacy warm
 * terracotta gradient (#c47a4e -> #8f4a2c) now share the Begin Practice
 * ochre-gold tokens from buttonStyles.js.
 *   - CompanionModePicker  #btn-focus
 *   - AmbientSoundscapeUI  .ambient-soundscape__fab (narrow sound entry)
 *   - TigerReflectionMoment Continue pill
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  PRIMARY_BTN_BORDER
} from './buttonStyles.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(path.join(here, name), 'utf8');

/** Body of the rule for `selector` that paints a background (skips layout-only media overrides). */
function ruleBody(src, selector) {
  let idx = src.indexOf(selector + ' {');
  assert.notEqual(idx, -1, 'missing rule ' + selector);
  while (idx !== -1) {
    const body = ruleBodyAt(src, idx);
    if (/background:/.test(body)) return body;
    idx = src.indexOf(selector + ' {', idx + 1);
  }
  assert.fail('no background rule for ' + selector);
}

function ruleBodyAt(src, idx) {
  const open = src.indexOf('{', idx);
  let close = src.indexOf('}', open);
  while (close !== -1 && /\$\{[^}]*$/.test(src.slice(open, close))) {
    close = src.indexOf('}', close + 1);
  }
  return src.slice(open + 1, close);
}

const LEGACY = [/#c47a4e/i, /#8f4a2c/i, /--color-cta-top/, /--color-cta-bottom/];

const FILES = ['CompanionModePicker.js', 'AmbientSoundscapeUI.js', 'TigerReflectionMoment.js'];

test('shared ochre-gold tokens keep the Begin Practice values', () => {
  assert.equal(PRIMARY_BTN_BG, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
  assert.equal(PRIMARY_BTN_BG_HOVER, 'linear-gradient(180deg, rgb(174, 139, 54) 0%, rgb(150, 118, 39) 100%)');
  assert.equal(PRIMARY_BTN_TEXT, '#fffaf2');
  assert.equal(PRIMARY_BTN_BORDER, 'transparent');
});

for (const [file, selector, hoverSelector] of [
  ['CompanionModePicker.js', '#btn-focus', '#btn-focus:hover'],
  ['AmbientSoundscapeUI.js', '.ambient-soundscape__fab', '.ambient-soundscape__fab:hover']
]) {
  test(file + ' ' + selector + ' uses shared ochre-gold tokens', () => {
    const src = read(file);
    assert.match(src, /from '\.\/buttonStyles\.js'/);
    const body = ruleBody(src, selector);
    assert.match(body, /background:\s*\$\{PRIMARY_BTN_BG\}/);
    assert.match(body, /color:\s*\$\{PRIMARY_BTN_TEXT\}/);
    assert.match(body, /border:\s*1px solid \$\{PRIMARY_BTN_BORDER\}/);
    assert.match(ruleBody(src, hoverSelector), /background:\s*\$\{PRIMARY_BTN_BG_HOVER\}/);
  });
}

test('AmbientSoundscapeUI active sound FAB stays on the ochre-gold hover token', () => {
  const body = ruleBody(read('AmbientSoundscapeUI.js'), '.ambient-soundscape__fab.is-active');
  assert.match(body, /background:\s*\$\{PRIMARY_BTN_BG_HOVER\}/);
});

test('TigerReflectionMoment Continue pill uses shared ochre-gold tokens', () => {
  const src = read('TigerReflectionMoment.js');
  assert.match(src, /from '\.\/buttonStyles\.js'/);
  const start = src.indexOf('const CONTINUE_PRIMARY_CSS = [');
  assert.notEqual(start, -1);
  const block = src.slice(start, src.indexOf('].join', start));
  assert.match(block, /`background:\$\{PRIMARY_BTN_BG\}`/);
  assert.match(block, /`color:\$\{PRIMARY_BTN_TEXT\}`/);
  assert.match(block, /`border:1px solid \$\{PRIMARY_BTN_BORDER\}`/);
  assert.match(src, /mouseenter[\s\S]{0,160}PRIMARY_BTN_BG_HOVER/);
  assert.match(src, /mouseleave[\s\S]{0,160}PRIMARY_BTN_BG\b/);
});

test('no legacy warm terracotta primary gradient remains in the three files', () => {
  for (const file of FILES) {
    const src = read(file);
    for (const legacy of LEGACY) {
      assert.doesNotMatch(src, legacy, file + ' still contains ' + legacy);
    }
  }
});
