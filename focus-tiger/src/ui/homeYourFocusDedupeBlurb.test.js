/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ui = readFileSync(new URL('./GrowthJourneyDetailUI.js', import.meta.url), 'utf8');
const copy = JSON.parse(
  readFileSync(new URL('../locales/slices/where-you-are-restore-copy.json', import.meta.url), 'utf8')
);

test('home left-rail Where card hides the repeated sitting-line sentence', () => {
  assert.match(
    ui,
    /this\.hereEl\.textContent = model\.here;\s*\/\/ Home left-rail Where card hides the minute track[\s\S]*?this\.hereEl\.hidden = Boolean\(this\._v2WhereScrollHost\);/
  );
  assert.match(ui, /this\.notLevelEl\.textContent = model\.notALevel;/);
  assert.match(ui, /this\.track\.hidden = true;/);
});

test('detail dialog still owns the sitting-line sentence when it is not embedded', () => {
  assert.match(ui, /this\.hereEl\.hidden = Boolean\(this\._v2WhereScrollHost\);/);
  assert.doesNotMatch(ui, /this\.hereEl\.hidden = true;/);
});

test('EN/ZH/JA keep the clearer not-a-level sentence and the sitting-line key', () => {
  assert.equal(
    copy.en.GROWTH_JOURNEY_NOT_A_LEVEL,
    'This is not a level. It marks how long you have sat on this device. Your Focus is the direction you chose.'
  );
  assert.equal(
    copy.en.GROWTH_JOURNEY_DETAIL_HERE,
    'This line follows the minutes you have sat on this device. Your Focus is the direction you chose.'
  );
  assert.match(copy.zh.GROWTH_JOURNEY_NOT_A_LEVEL, /这不是等级/);
  assert.match(copy.zh.GROWTH_JOURNEY_DETAIL_HERE, /这条线记着/);
  assert.match(copy.ja.GROWTH_JOURNEY_NOT_A_LEVEL, /等級ではありません/);
  assert.match(copy.ja.GROWTH_JOURNEY_DETAIL_HERE, /この線は/);
  for (const locale of ['en', 'zh', 'ja']) {
    assert.ok(copy[locale].GROWTH_JOURNEY_NOT_A_LEVEL.includes('Your Focus') || locale === 'ja');
  }
});

test('T136-K1b: Your Focus stays outside the compact drawer so it remains visible by default', () => {
  const keys = ui.match(/HOME_V2_WHERE_DRAWER_KEYS = Object\.freeze\(\[([\s\S]*?)\]\)/);
  assert.ok(keys, 'drawer keys declared');
  assert.doesNotMatch(keys[1], /yourFocusHost/);
  assert.match(ui, /this\._v2WhereScrollHost\) \{[\s\S]*?this\.yourFocusHost\.hidden = true;/);
});
