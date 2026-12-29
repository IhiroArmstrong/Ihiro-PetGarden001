/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  coordinateTrayTitle,
  formatTrayCountdown,
  normalizeMenuBarPracticeState
} from './trayPracticeCountdown.js';

describe('T148-K2: tray countdown + trayTodaySat coordination', () => {
  it('formats a concise m:ss countdown', () => {
    assert.equal(formatTrayCountdown(272), '4:32');
    assert.equal(formatTrayCountdown(5), '0:05');
    assert.equal(formatTrayCountdown(600), '10:00');
    assert.equal(formatTrayCountdown(-3), '0:00');
    assert.equal(formatTrayCountdown('x'), '0:00');
  });

  it('shows the countdown while a practice runs or is paused', () => {
    const base = { title: '12m', tooltip: 'Samatia — Yin', menuLabel: 'Today 12m' };
    const running = coordinateTrayTitle({
      practice: { active: true, mode: 'sit', remainingSec: 272, totalSec: 300 },
      basePresentation: base
    });
    assert.equal(running.title, '4:32');
    assert.equal(running.source, 'practice-countdown');
    assert.equal(running.menuLabel, 'Today 12m');
    const paused = coordinateTrayTitle({
      practice: { active: true, paused: true, remainingSec: 60 },
      basePresentation: base
    });
    assert.equal(paused.title, '1:00');
  });

  it('hands control back to trayTodaySat unchanged when practice ends', () => {
    const base = { title: '15m', tooltip: 'Samatia — Yin · weekend', menuLabel: 'Today 15m' };
    for (const practice of [null, undefined, { active: false, remainingSec: 99 }]) {
      const out = coordinateTrayTitle({ practice, basePresentation: base });
      assert.equal(out.title, '15m');
      assert.equal(out.tooltip, base.tooltip);
      assert.equal(out.menuLabel, 'Today 15m');
      assert.equal(out.source, 'today-sat');
    }
    const empty = coordinateTrayTitle({ practice: { active: false }, basePresentation: { title: '', tooltip: 'x', menuLabel: null } });
    assert.equal(empty.title, '');
  });

  it('normalizes malformed practice snapshots safely', () => {
    const n = normalizeMenuBarPracticeState({ active: 'yes', mode: 'confide', remainingSec: -5 });
    assert.equal(n.active, false);
    assert.equal(n.mode, 'sit');
    assert.equal(n.remainingSec, 0);
  });
});
