/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// FIX-70 audit: preference save hints vs confirm glyph, Tip Jar muted hint contrast,
// and the Focus Coins 5-minute duration hint.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  STAY_MINUTES_PER_POINT,
  durationPointsForTimedSession,

} from '../core/focusCoinsLedger.js';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..');
const read = (rel) => readFileSync(join(srcDir, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));

describe('preference save hint matches the idle confirm glyph (→)', () => {
  // The confirm button shows → until a save; ✓ only flashes for 2.2s after saving.
  const cases = [
    {
      ui: 'ui/ReminderPreferenceUI.js',
      hints: {
        en: json('locales/en.json')['reminder.confirm_hint'],
        zh: json('locales/zh.json')['reminder.confirm_hint'],
        ja: json('locales/ja.json')['reminder.confirm_hint']
      }
    },
    {
      ui: 'ui/WorkEndPreferenceUI.js',
      hints: {
        en: json('locales/slices/work-end.json').en.WORK_END_CONFIRM_HINT,
        zh: json('locales/slices/work-end.json').zh.WORK_END_CONFIRM_HINT,
        ja: json('locales/slices/work-end.json').ja.WORK_END_CONFIRM_HINT
      }
    }
  ];

  for (const { ui, hints } of cases) {
    it(ui + ' idle confirm glyph is → and hints point at → (not the saved ✓)', () => {
      assert.match(read(ui), /confirmBtn\.textContent = showSaved \? '✓' : '→'/);
      for (const [locale, hint] of Object.entries(hints)) {
        assert.equal(typeof hint, 'string', locale);
        const namesArrow = hint.includes('→') || hint.includes('右箭头');
        assert.ok(namesArrow, locale + ' hint should name the → button: ' + hint);
        assert.ok(!hint.includes('✓'), locale + ' hint must not name the saved ✓: ' + hint);
      }
    });
  }
});

describe('Tip Jar kindness-badge empty hint contrast', () => {
  it('uses the secondary ink #52473b instead of the translucent muted brown', () => {
    const src = read('ui/TipJarUI.js');
    const block = src.match(/\.yin-tip-jar__badge-empty \{[^}]*\}/);
    assert.ok(block, 'badge-empty rule exists');
    assert.match(block[0], /color: var\(--ft-ink-secondary, #52473b\);/);
    assert.doesNotMatch(block[0], /rgba\(92, 67, 48, 0\.72\)/);
  });
});

describe('Focus Coins duration hint 5-minute floor matches the ledger', () => {
  it('Stay timed sessions earn the first point at exactly 5 minutes', () => {
    assert.equal(STAY_MINUTES_PER_POINT, 5);
    const stay = 'stay';
    assert.equal(durationPointsForTimedSession(stay, 4), 0);
    assert.equal(durationPointsForTimedSession(stay, 5), 1);
  });

  it('en/zh/ja hints keep naming 5 minutes', () => {
    const slice = json('locales/slices/focus-coins-duration-hint.json');
    for (const locale of ['en', 'zh', 'ja']) {
      assert.match(slice[locale].FOCUS_COINS_DURATION_HINT, /5/, locale);
    }
  });
});
