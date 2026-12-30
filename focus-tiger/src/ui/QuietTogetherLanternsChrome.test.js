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

import {
  LANTERN_OVERLAP_YIELD_CLASS,
  lanternRectsOverlap,
  lanternStackOverlapsObstacles
} from './QuietTogetherLanternsChrome.js';

test('#41 overlap: yields while the gold lantern stack overlaps left-rail text or cards', () => {
  assert.match(src, /LANTERN_OVERLAP_YIELD_CLASS = 'is-overlap-yield'/);
  assert.match(
    src,
    /#quiet-together-lanterns\.quiet-together-lanterns\.is-overlap-yield \{([^}]*)\}/
  );
  const rule = src.match(
    /#quiet-together-lanterns\.quiet-together-lanterns\.is-overlap-yield \{([^}]*)\}/
  );
  assert.match(rule[1], /visibility:\s*hidden\s*!important/);
  assert.match(rule[1], /opacity:\s*0\s*!important/);
  // Reflection mutual exclusion stays intact.
  assert.match(src, /body:has\(#tiger-reflection-moment\)/);
  // No new fixed layer is introduced.
  assert.equal((src.match(/position:\s*fixed;/g) || []).length, 1);
  assert.equal(LANTERN_OVERLAP_YIELD_CLASS, 'is-overlap-yield');
});

test('#41 overlap: rectangle test detects the lantern caption over left-rail text', () => {
  const caption = { left: 40, top: 520, right: 200, bottom: 542 };
  const leftRailLine = { left: 30, top: 512, right: 240, bottom: 534 };
  const stageSlot = { left: 348, top: 547, right: 509, bottom: 607 };
  assert.equal(lanternRectsOverlap(caption, leftRailLine), true);
  assert.equal(lanternRectsOverlap(stageSlot, leftRailLine), false);
  // Touching edges are not an overlap.
  assert.equal(
    lanternRectsOverlap(
      { left: 0, top: 0, right: 10, bottom: 10 },
      { left: 10, top: 0, right: 20, bottom: 10 }
    ),
    false
  );
  assert.equal(lanternRectsOverlap(null, caption), false);
});

test('#41 overlap: left rail box is reserved; hidden obstacles are ignored', () => {
  const root = {
    hidden: false,
    contains: () => false,
    getBoundingClientRect: () => ({ left: 40, top: 520, right: 200, bottom: 580, width: 160, height: 60 })
  };
  const rail = (hidden) => ({
    id: 'ft-home-v2-left',
    hidden,
    contains: () => false,
    getBoundingClientRect: () => ({ left: 16, top: 56, right: 259, bottom: 736, width: 243, height: 680 })
  });
  const docWith = (els) => ({ querySelectorAll: () => els });
  assert.equal(lanternStackOverlapsObstacles(root, docWith([rail(false)])), true);
  assert.equal(lanternStackOverlapsObstacles(root, docWith([rail(true)])), false);
  const clearRoot = {
    ...root,
    getBoundingClientRect: () => ({ left: 348, top: 547, right: 509, bottom: 607, width: 161, height: 60 })
  };
  assert.equal(lanternStackOverlapsObstacles(clearRoot, docWith([rail(false)])), false);
});
