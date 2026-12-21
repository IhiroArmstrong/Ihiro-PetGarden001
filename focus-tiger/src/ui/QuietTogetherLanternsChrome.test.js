/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'QuietTogetherLanternsChrome.js'), 'utf8');

test('refresh prefers live sitting snapshot over cached chrome count', () => {
  assert.match(
    src,
    /const snapshot = getLanternSittingSnapshot\(\);\s*let sitting = snapshot != null \? snapshot : this\._sitting;/
  );
});

test('uses svg lantern shells instead of css dots', () => {
  assert.match(src, /createPresenceLanternShell/);
  assert.match(src, /quiet-together-lanterns__lantern/);
  assert.doesNotMatch(src, /quiet-together-lanterns__dot/);
});

test('sits above the arrive notice glass and still cannot be clicked', () => {
  assert.match(src, /z-index:\s*\$\{Z\.CLUSTER\}/);
  assert.match(src, /pointer-events:\s*none/);
});

test('debugLanterns preview bypasses presence gates', () => {
  assert.match(src, /readDebugLanternsQueryFlag/);
  assert.match(src, /DEBUG_LANTERNS_GLOBAL_MOCK_COUNT/);
});

test('yields (hidden) while the Reflection panel is mounted', () => {
  const rule = src.match(
    /body:has\(#tiger-reflection-moment\) #quiet-together-lanterns\.quiet-together-lanterns \{([^}]*)\}/
  );
  assert.ok(rule, 'expected a Reflection-yield rule for #quiet-together-lanterns');
  assert.match(rule[1], /visibility:\s*hidden\s*!important/);
  assert.match(rule[1], /opacity:\s*0\s*!important/);
  assert.match(rule[1], /pointer-events:\s*none\s*!important/);
});

test('Reflection yield is injected with the lantern chrome styles', () => {
  assert.match(src, /style\.id = STYLE_ID;[\s\S]*body:has\(#tiger-reflection-moment\)[\s\S]*document\.head\.appendChild\(style\)/);
});
