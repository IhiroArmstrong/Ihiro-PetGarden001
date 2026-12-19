/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// TD-03 Cluster H — Mindful Theater (Zen Cinema) regressions:
//  P2: first-open grid scrollport must fit two full rows (3-line titles) instead
//      of cutting the lower-row title mid-line at 280px.
//  P3: selected tile ring must be clearly stronger than the unselected border,
//      and .is-selected / [aria-pressed="true"] must share the same rule.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ZEN_CINEMA_FILMS } from '../core/zenCinemaConfig.js';

const src = readFileSync(
  fileURLToPath(new URL('./ZenCinemaCardUI.js', import.meta.url)),
  'utf8'
);

function ruleBody(selectorFragment) {
  const idx = src.indexOf(selectorFragment);
  assert.notEqual(idx, -1, 'missing selector: ' + selectorFragment);
  const open = src.indexOf('{', idx);
  const close = src.indexOf('}', open);
  return src.slice(open + 1, close);
}

function alphaOf(rgba) {
  const m = rgba.match(/rgba\([^)]*,\s*([\d.]+)\s*\)/);
  assert.ok(m, 'not rgba: ' + rgba);
  return Number(m[1]);
}

describe('TD-03 Cluster H · Zen Cinema grid clip + selection', () => {
  it('has six curated films (three rows of two)', () => {
    assert.equal(ZEN_CINEMA_FILMS.length, 6);
  });

  it('P2: grid scrollport fits two full rows incl. padding and still scrolls', () => {
    const grid = ruleBody('.zen-cinema-card__grid {');
    assert.match(grid, /overflow:\s*auto/);
    assert.doesNotMatch(grid, /min\(42vh,\s*280px\)/);
    const mh = grid.match(/max-height:\s*min\((\d+)vh,\s*(\d+)px\)/);
    assert.ok(mh, 'grid max-height should be min(<vh>vh, <px>px)');
    const capPx = Number(mh[2]);
    const pad = grid.match(/padding:\s*(\d+)px/);
    const padPx = pad ? Number(pad[1]) : 0;

    // Geometry mirrors the CSS: 2-col grid, 8px gap, tile padding 4 + border 1.5,
    // 16:9 thumb, 6px gap, 11px label at line-height 1.35.
    const cardInner = 360 - 2 * 16;
    const tileOuter = (cardInner - 2 * padPx - 8) / 2;
    const thumbW = tileOuter - 2 * 4 - 2 * 1.5;
    const thumbH = (thumbW * 9) / 16;
    const line = 11 * 1.35;
    const tile = (lines) => 2 * 4 + 2 * 1.5 + thumbH + 6 + lines * line;
    const twoRows = 2 * padPx + tile(2) + 8 + tile(3);
    const thirdRowStart = twoRows + 8;

    assert.ok(
      capPx >= Math.ceil(twoRows),
      'cap ' + capPx + 'px must cover two rows ' + twoRows.toFixed(1) + 'px'
    );
    assert.ok(
      capPx < thirdRowStart + thumbH / 2,
      'cap ' + capPx + 'px should not swallow the third row (scroll affordance)'
    );
    // Short viewports: vh term must not re-introduce the clip on common heights.
    assert.ok(Number(mh[1]) >= 50, 'vh term should stay >= 50vh');
  });

  it('P2 follow-up: 1280x800 cap covers the measured 2nd-row tile incl. ring padding', () => {
    // Browser measurement at 1280x800 (origin/develop 7652543b2): the 2nd-row
    // right tile ("The Rarest Porcelain on Earth…", 4 label lines) ends 311.2px
    // below the grid top; the 3rd row starts at 319.2px. 296px still clipped it.
    const grid = ruleBody('.zen-cinema-card__grid {');
    const mh = grid.match(/max-height:\s*min\((\d+)vh,\s*(\d+)px\)/);
    assert.ok(mh);
    const capPx = Number(mh[2]);
    const pad = grid.match(/padding:\s*(\d+)px/);
    const padPx = pad ? Number(pad[1]) : 0;
    const measuredSecondRowTileBottom = 311.2;
    const measuredThirdRowStart = 319.2;
    assert.ok(
      capPx >= Math.ceil(measuredSecondRowTileBottom + padPx),
      'cap ' + capPx + 'px must cover measured 2nd row ' + (measuredSecondRowTileBottom + padPx) + 'px'
    );
    assert.ok(
      capPx < measuredThirdRowStart,
      'cap ' + capPx + 'px should keep the 3rd row below the fold (scroll affordance)'
    );
  });

  it('P3: selected tile has a stronger ring and matches aria-pressed', () => {
    const selIdx = src.indexOf('.zen-cinema-card__tile.is-selected');
    assert.notEqual(selIdx, -1);
    const block = src.slice(selIdx, src.indexOf('}', selIdx));
    assert.match(block, /\.zen-cinema-card__tile\[aria-pressed='true'\]/);

    const base = ruleBody('.zen-cinema-card__tile {');
    const baseBorder = base.match(/border:\s*[\d.]+px solid (rgba\([^)]*\))/);
    assert.ok(baseBorder);
    const selBorder = block.match(/border-color:\s*(rgba\([^)]*\))/);
    assert.ok(selBorder);
    assert.ok(
      alphaOf(selBorder[1]) >= alphaOf(baseBorder[1]) + 0.4,
      'selected border should be much more opaque than the resting border'
    );
    const ring = block.match(/0 0 0 (\d+(?:\.\d+)?)px (rgba\([^)]*\))/);
    assert.ok(ring, 'selected tile should draw an outer ring');
    assert.ok(Number(ring[1]) >= 2, 'outer ring should be at least 2px');
    assert.ok(alphaOf(ring[2]) >= 0.7, 'outer ring should be clearly visible');
  });
});
