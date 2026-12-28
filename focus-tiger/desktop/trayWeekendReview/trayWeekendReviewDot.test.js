/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  TRAY_WEEKEND_REVIEW_SET_CHANNEL,
  WEEKEND_REVIEW_TOOLTIP,
  attachTrayWeekendReviewIpc,
  computeWeekendReviewTrayState,
  createTrayWeekendReviewDot,
  localIsoWeekKey
} from './trayWeekendReviewDot.js';

const here = dirname(fileURLToPath(import.meta.url));

// 2026-12-28 is a Monday.
const at = (day, hour = 10) => new Date(2026, 11, day, hour, 0, 0);

describe('T138-K2 tray weekend review dot', () => {
  it('stays off Monday through Friday', () => {
    for (const day of [28, 29, 30, 31]) {
      const s = computeWeekendReviewTrayState({ now: at(day) });
      assert.equal(s.showDot, false, String(day));
      assert.equal(s.tooltip, '');
    }
    const fri = computeWeekendReviewTrayState({ now: new Date(2027, 0, 1, 10) });
    assert.equal(fri.showDot, false);
  });

  it('shows a subtle dot and gentle tooltip on an unreviewed Saturday and Sunday', () => {
    const sat = computeWeekendReviewTrayState({ now: new Date(2027, 0, 2, 9), locale: 'en' });
    assert.equal(sat.showDot, true);
    assert.equal(sat.tooltip, 'A quiet moment to look back on your week');
    const sun = computeWeekendReviewTrayState({ now: new Date(2027, 0, 3, 20), locale: 'ja' });
    assert.equal(sun.showDot, true);
    assert.equal(sun.tooltip, WEEKEND_REVIEW_TOOLTIP.ja);
    assert.equal(sat.weekKey, sun.weekKey);
  });

  it('hides the dot once this week has a recorded quiet review', () => {
    const now = new Date(2027, 0, 2, 9);
    const weekKey = localIsoWeekKey(now);
    assert.equal(
      computeWeekendReviewTrayState({ now, lastReviewWeekKey: weekKey }).showDot,
      false
    );
    assert.equal(
      computeWeekendReviewTrayState({ now, hasReviewedThisWeek: true }).showDot,
      false
    );
    // A review from the previous week does not hide this weekend.
    assert.equal(
      computeWeekendReviewTrayState({ now, lastReviewWeekKey: '2026-W52' }).showDot,
      true
    );
  });

  it('decorates the tray title and tooltip only while the dot is on', () => {
    let now = new Date(2027, 0, 2, 9);
    const rt = createTrayWeekendReviewDot({ now: () => now });
    const base = { title: '12m', tooltip: '12 minutes sat today.', menuLabel: 'x' };
    const on = rt.decorate(base, 'en');
    assert.equal(on.title, '12m •');
    assert.match(on.tooltip, /A quiet moment to look back on your week$/);
    assert.equal(on.menuLabel, 'x');
    rt.markWeeklyReviewSeen();
    const off = rt.decorate(base, 'en');
    assert.equal(off.title, '12m');
    assert.equal(off.weekendReviewDot, false);
    now = new Date(2026, 11, 30, 9);
    assert.equal(rt.decorate({ title: '', tooltip: 'Samatia' }, 'en').title, '');
  });

  it('exposes the T136 setter over IPC', async () => {
    const now = new Date(2027, 0, 3, 9);
    let changes = 0;
    const rt = createTrayWeekendReviewDot({ now: () => now, onChange: () => (changes += 1) });
    const handlers = new Map();
    attachTrayWeekendReviewIpc({
      ipcMain: { handle: (ch, fn) => handlers.set(ch, fn) },
      runtime: rt
    });
    assert.equal(rt.compute('en').showDot, true);
    const res = await handlers.get(TRAY_WEEKEND_REVIEW_SET_CHANNEL)(
      {},
      { hasReviewedThisWeek: true }
    );
    assert.equal(res.ok, true);
    assert.equal(rt.compute('en').showDot, false);
    rt.setWeekendReviewState({ lastReviewWeekKey: '' , hasReviewedThisWeek: false });
    assert.equal(rt.compute('en').showDot, true);
    assert.ok(changes >= 2);
  });

  it('never uses Notification or localStorage, and tooltip copy matches the slice', () => {
    for (const f of ['trayWeekendReviewDot.js']) {
      const src = readFileSync(join(here, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(src, /new Notification|Notification\.isSupported|showSessionEndNotification\(/);
    }
    const dotSrc = readFileSync(join(here, 'trayWeekendReviewDot.js'), 'utf8');
    assert.doesNotMatch(dotSrc.replace(/\/\*[\s\S]*?\*\//g, ''), /localStorage/);
    const slice = JSON.parse(
      readFileSync(
        join(here, '../../src/locales/slices/t138-k2-login-item-tray-dot.json'),
        'utf8'
      )
    );
    for (const loc of ['en', 'ja', 'zh']) {
      assert.equal(slice[loc].TRAY_WEEKEND_REVIEW_TOOLTIP, WEEKEND_REVIEW_TOOLTIP[loc]);
    }
  });
});
