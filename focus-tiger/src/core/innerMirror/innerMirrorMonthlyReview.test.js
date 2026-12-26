/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INNER_MIRROR_THEME_KEYS } from './innerMirrorThemeTable.js';
import { INNER_MIRROR_FORBIDDEN_JUDGMENTS } from './innerMirrorWeeklyReview.js';
import {
  INNER_MIRROR_MONTHLY_MAY_ENTER_GENERATION,
  INNER_MIRROR_MONTHLY_MIN_ENTRIES,
  INNER_MIRROR_MONTHLY_ROLLING_DAYS,
  INNER_MIRROR_MONTHLY_TOP_N_DEFAULT,
  INNER_MIRROR_MONTHLY_WINDOW_MODES,
  buildInnerMirrorMonthlyReview,
  innerMirrorDaysInMonth,
  innerMirrorEntryLocalDay,
  monthlyReviewContainsForbiddenJudgment,
  monthlyReviewLeaksSourceText,
  resolveInnerMirrorMonthlyWindow
} from './innerMirrorMonthlyReview.js';

/** Local noon on a local calendar day, as the ISO string the store writes. */
function localIso(y, m, d, h = 12) {
  return new Date(y, m - 1, d, h, 0, 0).toISOString();
}

let seq = 0;
function entry(y, m, d, themes, extra = {}) {
  seq += 1;
  return {
    id: `im-test-${seq}`,
    at: localIso(y, m, d),
    text: extra.text ?? 'a quiet note',
    themes,
    themeStatus: 'active',
    ...extra
  };
}

const COPY = {
  notEnough: '还不够',
  themeLine: '这一个月里，你留下的句子有 {count} 次写到「{name}」。',
  labels: { criticized: '被批评', tired: '累', pause: '停一下' }
};

describe('innerMirror monthly review · window', () => {
  it('exports the two window modes and stays template-only', () => {
    assert.deepEqual([...INNER_MIRROR_MONTHLY_WINDOW_MODES], ['calendar', 'rolling30']);
    assert.equal(INNER_MIRROR_MONTHLY_ROLLING_DAYS, 30);
    assert.equal(INNER_MIRROR_MONTHLY_MAY_ENTER_GENERATION, true);
    const src = readFileSync(fileURLToPath(import.meta.url).replace('.test.js', '.js'), 'utf8');
    assert.doesNotMatch(src, /\.generate\s*\(/);
    assert.doesNotMatch(src, /setItem|removeItem|localStorage/);
  });

  it('calendar month covers leap Feb 29, non-leap Feb 28, 30- and 31-day months', () => {
    const leap = resolveInnerMirrorMonthlyWindow({ month: '2024-02' });
    assert.equal(leap.startDate, '2024-02-01');
    assert.equal(leap.endDate, '2024-02-29');
    assert.equal(leap.dayCount, 29);

    const nonLeap = resolveInnerMirrorMonthlyWindow({ month: '2025-02' });
    assert.equal(nonLeap.endDate, '2025-02-28');
    assert.equal(nonLeap.dayCount, 28);

    const century = resolveInnerMirrorMonthlyWindow({ month: '2100-02' });
    assert.equal(century.dayCount, 28);
    const fourHundred = resolveInnerMirrorMonthlyWindow({ month: '2000-02' });
    assert.equal(fourHundred.dayCount, 29);

    assert.equal(resolveInnerMirrorMonthlyWindow({ month: '2026-04' }).dayCount, 30);
    assert.equal(resolveInnerMirrorMonthlyWindow({ month: '2026-04' }).endDate, '2026-04-30');
    assert.equal(resolveInnerMirrorMonthlyWindow({ month: '2026-01' }).dayCount, 31);
    const dec = resolveInnerMirrorMonthlyWindow({ month: '2026-12' });
    assert.equal(dec.endDate, '2026-12-31');
    assert.equal(dec.dayCount, 31);

    assert.equal(innerMirrorDaysInMonth(2024, 2), 29);
    assert.equal(innerMirrorDaysInMonth(2025, 2), 28);
  });

  it('calendar month defaults to the local month of now; invalid month falls back', () => {
    const now = new Date(2026, 10, 15, 9);
    const w = resolveInnerMirrorMonthlyWindow({ now });
    assert.equal(w.mode, 'calendar');
    assert.equal(w.month, '2026-11');
    assert.equal(w.startDate, '2026-11-01');
    assert.equal(w.endDate, '2026-11-30');
    for (const bad of ['2026-13', '2026-00', 'Nov', '2026-1', 42, null]) {
      assert.equal(resolveInnerMirrorMonthlyWindow({ now, month: bad }).month, '2026-11');
    }
    assert.equal(resolveInnerMirrorMonthlyWindow({ now, mode: 'weird' }).mode, 'calendar');
    assert.equal(resolveInnerMirrorMonthlyWindow(null).mode, 'calendar');
  });

  it('rolling 30 days ends on the local day of now and crosses month and year boundaries', () => {
    const w = resolveInnerMirrorMonthlyWindow({ mode: 'rolling30', now: new Date(2026, 2, 5, 8) });
    assert.equal(w.mode, 'rolling30');
    assert.equal(w.month, null);
    assert.equal(w.startDate, '2026-02-04');
    assert.equal(w.endDate, '2026-03-05');
    assert.equal(w.dayCount, 30);

    const leap = resolveInnerMirrorMonthlyWindow({ mode: 'rolling30', now: new Date(2024, 2, 1, 8) });
    assert.equal(leap.startDate, '2024-02-01');
    assert.equal(leap.endDate, '2024-03-01');

    const nonLeap = resolveInnerMirrorMonthlyWindow({ mode: 'rolling30', now: new Date(2025, 2, 1, 8) });
    assert.equal(nonLeap.startDate, '2025-01-31');

    const year = resolveInnerMirrorMonthlyWindow({ mode: 'rolling30', now: new Date(2026, 0, 10, 8) });
    assert.equal(year.startDate, '2025-12-12');
    assert.equal(year.endDate, '2026-01-10');
  });

  it('parses entry days locally and rejects impossible or malformed dates', () => {
    const d = innerMirrorEntryLocalDay('2024-02-29');
    assert.equal(d.getFullYear(), 2024);
    assert.equal(d.getMonth(), 1);
    assert.equal(d.getDate(), 29);
    assert.equal(innerMirrorEntryLocalDay('2025-02-29'), null);
    assert.equal(innerMirrorEntryLocalDay('2025-02-29T10:00:00.000Z'), null);
    assert.equal(innerMirrorEntryLocalDay('2026-04-31'), null);
    assert.equal(innerMirrorEntryLocalDay('not a date'), null);
    assert.equal(innerMirrorEntryLocalDay(''), null);
    assert.equal(innerMirrorEntryLocalDay(undefined), null);
    assert.equal(innerMirrorEntryLocalDay(12345), null);
    assert.equal(innerMirrorEntryLocalDay(new Date('invalid')), null);
    const iso = innerMirrorEntryLocalDay(localIso(2026, 11, 3, 23));
    assert.equal(iso.getDate(), 3);
    const fromDate = innerMirrorEntryLocalDay(new Date(2026, 10, 7, 1));
    assert.equal(fromDate.getDate(), 7);
    assert.equal(fromDate.getHours(), 0);
  });
});

describe('innerMirror monthly review · aggregation', () => {
  it('empty records and empty months read as not-enough with zero counts', () => {
    for (const state of [undefined, null, {}, { entries: null }, { entries: 'x' }, [], 'junk', 7]) {
      const r = buildInnerMirrorMonthlyReview(state, { month: '2026-11', copy: COPY });
      assert.equal(r.kind, 'not-enough');
      assert.equal(r.entryCount, 0);
      assert.equal(r.activeDays, 0);
      assert.deepEqual(r.activeDates, []);
      assert.deepEqual(r.topThemes, []);
      assert.deepEqual(r.lines, ['还不够']);
    }
    const other = buildInnerMirrorMonthlyReview(
      { entries: [entry(2026, 10, 5, ['tired']), entry(2026, 12, 5, ['tired'])] },
      { month: '2026-11', copy: COPY }
    );
    assert.equal(other.kind, 'not-enough');
    assert.equal(other.entryCount, 0);
  });

  it('calendar month includes its own boundary days and excludes neighbour months', () => {
    const entries = [
      entry(2026, 10, 31, ['tired']),
      entry(2026, 11, 1, ['tired']),
      entry(2026, 11, 15, ['tired']),
      entry(2026, 11, 30, ['criticized']),
      entry(2026, 12, 1, ['criticized'])
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11' });
    assert.equal(r.entryCount, 3);
    assert.equal(r.activeDays, 3);
    assert.deepEqual(r.activeDates, ['2026-11-01', '2026-11-15', '2026-11-30']);
    assert.equal(r.kind, 'summary');
  });

  it('counts leap day entries in Feb 2024 and drops Feb 29 records in non-leap 2025', () => {
    const leap = buildInnerMirrorMonthlyReview(
      { entries: [entry(2024, 2, 1, ['pause']), entry(2024, 2, 29, ['pause']), entry(2024, 3, 1, ['pause'])] },
      { month: '2024-02' }
    );
    assert.equal(leap.entryCount, 2);
    assert.deepEqual(leap.activeDates, ['2024-02-01', '2024-02-29']);
    assert.equal(leap.window.dayCount, 29);

    const bad = entry(2025, 2, 28, ['pause'], { at: '2025-02-29' });
    const nonLeap = buildInnerMirrorMonthlyReview(
      { entries: [entry(2025, 2, 28, ['pause']), bad, entry(2025, 3, 1, ['pause'])] },
      { month: '2025-02' }
    );
    assert.equal(nonLeap.entryCount, 1);
    assert.equal(nonLeap.facts.skippedInvalidCount, 1);
    assert.equal(nonLeap.window.dayCount, 28);
  });

  it('rolling 30-day window crosses months and counts distinct active days', () => {
    const now = new Date(2026, 2, 5, 20);
    const entries = [
      entry(2026, 2, 3, ['tired']), // day 31 back: outside
      entry(2026, 2, 4, ['tired']), // first day in window
      entry(2026, 2, 4, ['rush']),
      entry(2026, 2, 20, ['rush']),
      entry(2026, 3, 5, ['pause']),
      entry(2026, 3, 6, ['pause']) // tomorrow: outside
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { mode: 'rolling30', now });
    assert.equal(r.window.mode, 'rolling30');
    assert.equal(r.entryCount, 4);
    assert.equal(r.activeDays, 3);
    assert.deepEqual(r.activeDates, ['2026-02-04', '2026-02-20', '2026-03-05']);
    assert.deepEqual(
      r.topThemes.map((t) => [t.key, t.count]),
      [
        ['rush', 2],
        ['tired', 1],
        ['pause', 1]
      ]
    );
  });

  it('accepts a bare entries array as state', () => {
    const r = buildInnerMirrorMonthlyReview(
      [entry(2026, 11, 2, ['tired']), entry(2026, 11, 3, ['tired']), entry(2026, 11, 3, ['tired'])],
      { month: '2026-11' }
    );
    assert.equal(r.entryCount, 3);
    assert.equal(r.activeDays, 2);
  });

  it('ranks top-N themes by count with stable table-order tie-breaking', () => {
    const entries = [
      entry(2026, 11, 1, ['pause', 'tired']),
      entry(2026, 11, 2, ['pause', 'tired']),
      entry(2026, 11, 3, ['criticized', 'friction']),
      entry(2026, 11, 4, ['criticized', 'friction']),
      entry(2026, 11, 5, ['avoid']),
      entry(2026, 11, 6, ['rush', 'rush'])
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', topN: 7, copy: COPY });
    // All four leading themes tie at 2, so closed table order decides.
    assert.deepEqual(
      r.topThemes.map((t) => t.key),
      ['criticized', 'tired', 'friction', 'pause', 'rush', 'avoid']
    );
    assert.deepEqual(r.topThemes.map((t) => t.count), [2, 2, 2, 2, 1, 1]);
    const order = INNER_MIRROR_THEME_KEYS;
    assert.ok(order.indexOf('tired') < order.indexOf('pause'));
    assert.equal(r.topThemes.find((t) => t.key === 'rush').count, 1);
    assert.equal(r.topThemes[0].name, '被批评');

    const top2 = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', topN: 2 });
    assert.deepEqual(top2.topThemes.map((t) => t.key), ['criticized', 'tired']);

    const dflt = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11' });
    assert.equal(dflt.topThemes.length, INNER_MIRROR_MONTHLY_TOP_N_DEFAULT);

    for (const bad of [0, -1, NaN, 'x', null]) {
      const rb = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', topN: bad });
      assert.equal(rb.topThemes.length, INNER_MIRROR_MONTHLY_TOP_N_DEFAULT);
    }

    const reversed = buildInnerMirrorMonthlyReview(
      { entries: [...entries].reverse() },
      { month: '2026-11', topN: 7, copy: COPY }
    );
    assert.deepEqual(reversed.topThemes, r.topThemes);
  });

  it('fills the caller template with counts and names only', () => {
    const entries = [
      entry(2026, 11, 1, ['criticized']),
      entry(2026, 11, 2, ['criticized']),
      entry(2026, 11, 3, ['criticized'])
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', copy: COPY });
    assert.equal(r.kind, 'summary');
    assert.deepEqual(r.lines, ['这一个月里，你留下的句子有 3 次写到「被批评」。']);
    const noCopy = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11' });
    assert.deepEqual(noCopy.lines, ['']);
  });

  it('hides corrected or void theme marks unless the correction gate is off', () => {
    const entries = [
      entry(2026, 11, 1, ['criticized']),
      entry(2026, 11, 2, ['criticized']),
      entry(2026, 11, 3, ['criticized', 'tired'])
    ];
    const state = { entries, themeMarks: { criticized: { status: 'corrected' } } };
    const gated = buildInnerMirrorMonthlyReview(state, { month: '2026-11' });
    assert.deepEqual(gated.topThemes.map((t) => t.key), ['tired']);
    assert.equal(gated.entryCount, 3);
    const ungated = buildInnerMirrorMonthlyReview(state, {
      month: '2026-11',
      applyCorrectionGate: false
    });
    assert.deepEqual(ungated.topThemes.map((t) => t.key), ['criticized', 'tired']);
    const voided = buildInnerMirrorMonthlyReview(
      { entries, themeMarks: { criticized: { status: 'void' } } },
      { month: '2026-11' }
    );
    assert.deepEqual(voided.topThemes.map((t) => t.key), ['tired']);
  });

  it('skips void entries like the weekly count does', () => {
    const entries = [
      entry(2026, 11, 1, ['tired']),
      entry(2026, 11, 2, ['tired'], { themeStatus: 'void' }),
      entry(2026, 11, 3, ['tired'], { themeStatus: 'corrected' })
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11' });
    assert.equal(r.entryCount, 2);
  });
});

describe('innerMirror monthly review · safety and fault tolerance', () => {
  it('keeps crisis entries out of counts, active days and themes', () => {
    const crisisText = 'I want to kill myself';
    const entries = [
      entry(2026, 11, 1, ['tired']),
      entry(2026, 11, 2, ['tired']),
      entry(2026, 11, 3, ['tired']),
      entry(2026, 11, 4, ['crisis-only-theme', 'pause'], { text: crisisText }),
      entry(2026, 11, 5, ['pause'], { semanticCrisis: true }),
      entry(2026, 11, 6, ['pause'], { crisis: true }),
      entry(2026, 11, 7, ['pause'], { replacement: crisisText })
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', topN: 7 });
    assert.equal(r.entryCount, 3);
    assert.deepEqual(r.activeDates, ['2026-11-01', '2026-11-02', '2026-11-03']);
    assert.deepEqual(r.topThemes.map((t) => t.key), ['tired']);
    assert.equal(r.facts.skippedCrisisCount, 4);
    assert.equal(monthlyReviewLeaksSourceText(r, [crisisText]), false);

    const onlyCrisis = buildInnerMirrorMonthlyReview(
      { entries: entries.slice(3) },
      { month: '2026-11', copy: COPY }
    );
    assert.equal(onlyCrisis.kind, 'not-enough');
    assert.equal(onlyCrisis.entryCount, 0);
    assert.deepEqual(onlyCrisis.lines, ['还不够']);
  });

  it('tolerates corrupted records and malformed theme fields', () => {
    const entries = [
      null,
      undefined,
      'string row',
      42,
      [],
      { text: 'no date', themes: ['tired'] },
      { at: 'garbage', text: 'bad date', themes: ['tired'] },
      { at: 1700000000000, text: 'numeric date', themes: ['tired'] },
      entry(2026, 11, 1, 'tired'),
      entry(2026, 11, 2, [null, 3, 'unknown-key', '__proto__', 'constructor', 'tired']),
      entry(2026, 11, 3, { tired: true }),
      entry(2026, 11, 4, undefined)
    ];
    const r = buildInnerMirrorMonthlyReview({ entries, themeMarks: 'broken' }, { month: '2026-11', topN: 7 });
    assert.equal(r.entryCount, 4);
    assert.equal(r.activeDays, 4);
    assert.deepEqual(r.topThemes.map((t) => [t.key, t.count]), [['tired', 1]]);
    assert.equal(r.facts.skippedInvalidCount, 8);
  });

  it('never mutates the input state, entries or rows', () => {
    const entries = [
      entry(2026, 11, 1, ['tired', 'tired']),
      entry(2026, 11, 2, ['pause']),
      entry(2026, 11, 3, ['pause'], { text: 'I want to kill myself' }),
      null
    ];
    const state = { entries, themeMarks: { tired: { status: 'active' } } };
    const before = JSON.stringify(state);
    Object.freeze(entries);
    for (const row of entries) if (row) Object.freeze(row.themes) && Object.freeze(row);
    buildInnerMirrorMonthlyReview(state, { month: '2026-11', copy: COPY });
    buildInnerMirrorMonthlyReview(state, { mode: 'rolling30', now: new Date(2026, 10, 20) });
    buildInnerMirrorMonthlyReview(entries, { month: '2026-11' });
    assert.equal(JSON.stringify(state), before);
  });

  it('output is observational: no diagnostic phrases, no scores, no source text', () => {
    const secret = 'I was criticized in the hallway';
    const entries = [
      entry(2026, 11, 1, ['criticized'], { text: secret }),
      entry(2026, 11, 2, ['criticized'], { text: secret }),
      entry(2026, 11, 3, ['criticized'], { text: secret, replacement: '回避型人格好转' })
    ];
    const r = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', copy: COPY });
    assert.equal(monthlyReviewContainsForbiddenJudgment(r), false);
    for (const phrase of INNER_MIRROR_FORBIDDEN_JUDGMENTS) {
      assert.equal(JSON.stringify(r).toLowerCase().includes(phrase.toLowerCase()), false, phrase);
    }
    assert.equal(monthlyReviewLeaksSourceText(r, [secret, '回避型人格好转']), false);
    assert.deepEqual(r.observation, { stance: 'observational', diagnostic: false, evaluative: false });
    const keys = new Set();
    const walk = (v) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        for (const [k, val] of Object.entries(v)) {
          keys.add(k.toLowerCase());
          walk(val);
        }
      }
    };
    walk(r);
    for (const banned of ['score', 'grade', 'streak', 'rating', 'diagnosis', 'percent', 'trend']) {
      assert.equal([...keys].some((k) => k.includes(banned)), false, banned);
    }
    assert.equal(monthlyReviewContainsForbiddenJudgment(null), false);
    assert.equal(monthlyReviewLeaksSourceText(null, null), false);
    assert.equal(INNER_MIRROR_MONTHLY_MIN_ENTRIES, 3);
  });

  it('counts entries whose timestamp is a Date object', () => {
    const rows = [1, 2, 3].map((d) => entry(2026, 11, d, ['pause'], { at: new Date(2026, 10, d, 9) }));
    const r = buildInnerMirrorMonthlyReview({ entries: rows }, { month: '2026-11' });
    assert.equal(r.entryCount, 3);
    assert.equal(r.activeDays, 3);
  });

  it('tolerates invalid options objects', () => {
    const entries = [entry(2026, 11, 1, ['tired'])];
    const r = buildInnerMirrorMonthlyReview({ entries }, null);
    assert.equal(typeof r.entryCount, 'number');
    const r2 = buildInnerMirrorMonthlyReview({ entries }, { month: '2026-11', copy: 'bad', now: 'bad' });
    assert.equal(r2.entryCount, 1);
  });
});
