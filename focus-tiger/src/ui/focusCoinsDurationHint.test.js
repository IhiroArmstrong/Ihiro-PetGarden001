/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { STAY_MINUTES_PER_POINT } from '../core/focusCoinsLedger.js';
import {
  shouldShowFocusCoinsDurationHint
} from './focusCoinsDurationHint.js';
import focusCoinsDurationHintSlice from '../locales/slices/focus-coins-duration-hint.json' with { type: 'json' };

describe('focusCoinsDurationHint', () => {
  const here = dirname(fileURLToPath(import.meta.url));

  it('shows on product default and hides when ?focusCoins=0', () => {
    assert.equal(shouldShowFocusCoinsDurationHint({ search: '?product=1' }), true);
    assert.equal(
      shouldShowFocusCoinsDurationHint({ search: '?product=1&focusCoins=0' }),
      false
    );
  });

  it('locale hints name the currency and Stay-rate floor, without arcade copy', () => {
    assert.equal(STAY_MINUTES_PER_POINT, 5);
    const localesDir = join(here, '../locales');
    const forbidden = /earn|shop|limited|积分|金币|抽奖|错过|赶紧/i;
    const en = JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8'));
    const enHint =
      focusCoinsDurationHintSlice.en.FOCUS_COINS_DURATION_HINT ??
      en['focus_coins.duration_hint'];
    assert.match(enHint, /Focus Coins/i, 'en must use Focus Coins');
    assert.doesNotMatch(enHint, /[\u4e00-\u9fff]/, 'en must not mix CJK');
    assert.match(enHint, /5/, 'en must name the 5-minute floor');
    assert.equal(forbidden.test(enHint), false, 'en must stay observational');
    const zh = JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8'));
    const ja = JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'));
    const zhHint = focusCoinsDurationHintSlice.zh.FOCUS_COINS_DURATION_HINT;
    const jaHint = focusCoinsDurationHintSlice.ja.FOCUS_COINS_DURATION_HINT;
    assert.match(zhHint, /寅币/, 'zh uses 寅币');
    assert.match(jaHint, /寅コイン/, 'ja uses 寅コイン (not Chinese 寅币)');
    for (const [file, hint] of [
      ['zh.json', zhHint],
      ['ja.json', jaHint]
    ]) {
      assert.equal(typeof hint, 'string', file);
      assert.match(hint, /5/, `${file} must name the ${STAY_MINUTES_PER_POINT}-minute floor`);
      assert.equal(forbidden.test(hint), false, `${file} must stay observational`);
    }
  });

  it('Focus and Breath pickers mount the shared hint', () => {
    const focusSrc = readFileSync(join(here, 'FocusDurationPickerUI.js'), 'utf8');
    const breathSrc = readFileSync(join(here, 'MicroRitualUI.js'), 'utf8');
    assert.ok(focusSrc.includes('createFocusCoinsDurationHint'));
    assert.ok(breathSrc.includes('createFocusCoinsDurationHint'));
    assert.ok(focusSrc.includes('FOCUS_COINS_DURATION_HINT_ID'));
  });
});
