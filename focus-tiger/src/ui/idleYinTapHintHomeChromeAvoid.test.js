/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avoidHomeChromeForIdleYinTapHint } from './idleYinTapHintHomeChromeAvoid.js';

const here = dirname(fileURLToPath(import.meta.url));

// Measured on 375×812 /?product=1 with landscape + TODAY covering the 30% band.
const landscape375 = { left: 94, top: 64, right: 282, bottom: 175, width: 188, height: 111 };
const today375 = { left: 16, top: 56, right: 359, bottom: 248, width: 343, height: 192 };
const hint375 = { left: 47.5, top: 173, width: 280, height: 50 };

/**
 * @param {string} src
 * @param {string} fnName
 */
function sliceFunction(src, fnName) {
  const start = src.indexOf(`function ${fnName}`);
  assert.ok(start >= 0, `expected ${fnName}`);
  let depth = 0;
  let started = false;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '{') {
      depth += 1;
      started = true;
    } else if (ch === '}') {
      depth -= 1;
      if (started && depth === 0) return src.slice(start, i + 1);
    }
  }
  assert.fail(`unclosed ${fnName}`);
}

/**
 * @param {string} block
 * @param {'narrow' | 'wide'} kind
 */
function quickStartReturnBlock(block, kind) {
  const selector =
    kind === 'narrow' ? "#ft-narrow-home-quickstart" : "#ft-wide-home-quickstart";
  const marker = 'if (/quick-start/.test(sel))';
  const idx = block.indexOf(marker);
  assert.ok(idx >= 0, 'expected quick-start remap');
  const slice = block.slice(idx, idx + 220);
  assert.match(slice, new RegExp(`selector: '${selector}'`));
  return slice;
}

describe('idle Yin tap hint avoids landscape + TODAY chrome on 375', () => {
  it('drops the overlapping 375 hint just below the lowest chrome bottom', () => {
    const moved = avoidHomeChromeForIdleYinTapHint({
      ...hint375,
      obstacles: [landscape375, today375],
      viewportWidth: 375,
      viewportHeight: 812
    });
    assert.ok(moved, 'expected the overlapping hint to move');
    assert.equal(moved.top, today375.bottom + 10);
    assert.ok(moved.top >= today375.bottom, 'hint top must clear TODAY');
    assert.ok(moved.top >= landscape375.bottom, 'hint top must clear landscape');
    assert.ok(moved.left >= 12, 'hint must stay inside the left edge');
    assert.ok(moved.left + hint375.width <= 375 - 12, 'hint must stay inside the right edge');
  });

  it('leaves the hint alone when landscape / TODAY are not visible', () => {
    assert.equal(
      avoidHomeChromeForIdleYinTapHint({
        ...hint375,
        obstacles: [],
        viewportWidth: 375,
        viewportHeight: 812
      }),
      null
    );
    assert.equal(
      avoidHomeChromeForIdleYinTapHint({
        ...hint375,
        obstacles: [null, { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }],
        viewportWidth: 375,
        viewportHeight: 812
      }),
      null
    );
  });

  it('leaves a non-overlapping wide-desktop hint alone', () => {
    assert.equal(
      avoidHomeChromeForIdleYinTapHint({
        left: 500,
        top: 220,
        width: 280,
        height: 50,
        obstacles: [landscape375, today375],
        viewportWidth: 1280,
        viewportHeight: 800
      }),
      null
    );
  });

  it('clears landscape alone when TODAY is absent', () => {
    const moved = avoidHomeChromeForIdleYinTapHint({
      ...hint375,
      obstacles: [landscape375],
      viewportWidth: 375,
      viewportHeight: 812
    });
    assert.ok(moved);
    assert.equal(moved.top, landscape375.bottom + 10);
  });

  it('IdleYinTapAnchorUI wires the avoid helper for the visible hint', () => {
    const src = readFileSync(join(here, 'IdleYinTapAnchorUI.js'), 'utf8');
    assert.match(src, /avoidHomeChromeForIdleYinTapHint/);
    assert.match(src, /ft-landscape-suggest/);
    assert.match(src, /ft-home-v2-skeleton-left-today/);
    assert.match(src, /_layoutHint/);
    assert.match(src, /setHintVisible/);
  });
});

describe('narrow Breath practice tip stays below Begin Practice', () => {
  it('remapNarrowIdleHintAnchor places quick-start below the left ball (not above)', () => {
    const src = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    const block = sliceFunction(src, 'remapNarrowIdleHintAnchor');
    const qs = quickStartReturnBlock(block, 'narrow');
    assert.match(qs, /placement: 'below'/);
    assert.match(qs, /tip: 'top'/);
    assert.doesNotMatch(qs, /placement: 'above'/);
  });

  it('wide quick-start remap stays above (no wide regression)', () => {
    const src = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    const block = sliceFunction(src, 'remapWideIdleHintAnchor');
    const qs = quickStartReturnBlock(block, 'wide');
    assert.match(qs, /placement: 'above'/);
    assert.match(qs, /tip: 'bottom'/);
  });
});
