/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Armstrong 2026-12-27: unbonded / locked Yin's Collections artwork must show
// its true original colors. No darkening filter on thumbnails or the detail view.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = readFileSync(new URL('./FocusCoinsPanelUI.js', import.meta.url), 'utf8');

/** Collect `selector { body }` rules whose selector mentions one of the artwork hooks. */
function artworkRules() {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) {
    const selector = m[1].trim();
    if (/thumb-img|detail-img|__thumb\b/.test(selector)) {
      rules.push({ selector, body: m[2] });
    }
  }
  return rules;
}

function darkeningFilters(css) {
  const found = [];
  const filterRe = /(?:^|[;\s])(?:-webkit-)?filter\s*:\s*([^;]+)/g;
  let m;
  while ((m = filterRe.exec(css))) {
    const value = m[1];
    if (/grayscale\(|sepia\(/.test(value)) found.push(value.trim());
    for (const fn of value.matchAll(/(brightness|saturate|contrast|opacity)\(\s*([0-9.]+)\s*(%?)\s*\)/g)) {
      const n = Number(fn[2]) / (fn[3] === '%' ? 100 : 1);
      if (n < 1) found.push(value.trim());
    }
  }
  const opacityRe = /(?:^|[;\s])opacity\s*:\s*([0-9.]+)/g;
  while ((m = opacityRe.exec(css))) {
    if (Number(m[1]) < 1) found.push(`opacity: ${m[1]}`);
  }
  return found;
}

test('unbonded collections thumbnails and detail artwork carry no darkening filter', () => {
  assert.doesNotMatch(src, /brightness\(\s*0\.42\s*\)/);
  assert.doesNotMatch(src, /brightness\(\s*0\.5\s*\)/);
  assert.doesNotMatch(src, /saturate\(\s*0\.65\s*\)/);
  assert.doesNotMatch(src, /saturate\(\s*0\.7\s*\)/);

  const rules = artworkRules();
  assert.ok(rules.length > 0, 'expected artwork CSS rules in FocusCoinsPanelUI');
  for (const rule of rules) {
    assert.deepEqual(
      darkeningFilters(rule.body),
      [],
      `artwork rule "${rule.selector}" must not darken or dim the image`
    );
  }
});

test('pending state markers stay, and unbonded rows keep price / not-yet / gap indicators', () => {
  // Pending class and detail state still mark unbonded pieces (existing contract).
  assert.match(src, /'yin-coin-panel__thumb-img yin-coin-panel__thumb-img--pending'/);
  assert.match(src, /this\.detail\.dataset\.state = row\.owned \? 'collected' : 'pending'/);

  // Gentle unlock indicators remain the way bonded vs unbonded is told apart.
  assert.match(src, /price\.className = 'yin-coin-panel__price'/);
  assert.match(src, /faint\.dataset\.testid = 'yin-coin-not-yet'/);
  assert.match(src, /exchange\.dataset\.testid = 'yin-coin-exchange'/);
  assert.match(src, /gap\.dataset\.testid = 'yin-coin-gap'/);
  assert.match(src, /owned\.className = 'yin-coin-panel__owned yin-coin-panel__owned-seal'/);
});
