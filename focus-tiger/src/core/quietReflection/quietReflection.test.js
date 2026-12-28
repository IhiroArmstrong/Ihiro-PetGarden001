/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aggregateQuietReflectionWeek
} from './quietReflectionAggregate.js';
import {
  QUIET_REFLECTION_LINE_MAX_CHARS,
  QUIET_REFLECTION_STORAGE_KEY,
  markQuietReflectionEndedWithoutWriting,
  readQuietReflectionWeek,
  saveQuietReflectionWeek
} from './quietReflectionStore.js';
import { quietReflectionWeekKey } from './quietReflectionWeek.js';
import { readInnerMirrorState } from '../innerMirror/innerMirrorStore.js';
import { buildInnerMirrorWeeklyReview } from '../innerMirror/innerMirrorWeeklyReview.js';

// Monday 2026-12-28 10:00 local → ISO week 2026-W53.
const NOW = new Date(2026, 11, 28, 10, 0, 0);

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map
  };
}

const local = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString();

describe('quietReflection week key', () => {
  it('uses ISO weeks starting Monday', () => {
    assert.equal(quietReflectionWeekKey(NOW), '2026-W53');
    assert.equal(quietReflectionWeekKey(new Date(2026, 11, 27, 23)), '2026-W52');
    assert.equal(quietReflectionWeekKey(new Date(2027, 0, 1, 9)), '2026-W53');
  });
});

describe('aggregateQuietReflectionWeek', () => {
  it('aggregates this week real sittings, rituals and personal rituals', () => {
    const storage = memoryStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [
          { at: local(2026, 12, 20), minutes: 10, arrive: false, reflect: false },
          { at: local(2026, 12, 28), minutes: 5, arrive: false, reflect: false },
          { at: local(2026, 12, 30), minutes: 15, arrive: true, reflect: false },
          { at: local(2027, 1, 4), minutes: 15, arrive: false, reflect: false }
        ]
      }),
      'focus-tiger.ritual-completions.v1': JSON.stringify({
        entries: [
          { ritualId: 'morning', at: local(2026, 12, 29), selections: {} },
          { ritualId: 'morning', at: local(2026, 12, 31), selections: {} },
          { ritualId: 'work-transition', at: local(2026, 12, 21), selections: {} }
        ]
      }),
      'focus-tiger.custom-rituals.v1': JSON.stringify({
        schemaVersion: 1,
        rituals: [
          {
            id: 'r1',
            title: 'Evening tea pause',
            origin: 'user',
            steps: [{ kind: 'silence', seconds: 60 }],
            createdAt: local(2026, 12, 1),
            updatedAt: local(2026, 12, 1),
            lastUsedAt: local(2026, 12, 29)
          },
          {
            id: 'r2',
            title: 'Old ritual',
            origin: 'user',
            steps: [{ kind: 'silence', seconds: 60 }],
            createdAt: local(2026, 11, 1),
            updatedAt: local(2026, 11, 1),
            lastUsedAt: local(2026, 12, 10)
          }
        ]
      })
    });
    const before = JSON.stringify([...storage._map.entries()]);
    const agg = aggregateQuietReflectionWeek(storage, { now: NOW });
    assert.equal(JSON.stringify([...storage._map.entries()]), before, 'aggregation is read-only');
    assert.equal(agg.weekKey, '2026-W53');
    assert.equal(agg.weekStart, '2026-12-28');
    assert.equal(agg.weekEnd, '2027-01-03');
    assert.equal(agg.quietCount, 2);
    assert.equal(agg.quietCountSource, 'journey-log');
    assert.equal(agg.sittingMinutes, 20);
    const kinds = agg.practices.map((p) => [p.kind, p.id, p.count]);
    assert.deepEqual(kinds, [
      ['quiet-sit', 'quiet-sit', 2],
      ['ritual', 'morning', 2],
      ['personal-ritual', 'r1', 1]
    ]);
    assert.equal(agg.practices[2].ritualTitle, 'Evening tea pause');
    assert.equal(agg.isEmpty, false);
  });

  it('falls back to practice days only when the journey log has no sitting this week', () => {
    const storage = memoryStorage({
      'focus-tiger.practice-days.v1': JSON.stringify({
        days: ['2026-12-27', { date: '2026-12-29', totalMinutes: 10 }, { date: '2026-12-31', totalMinutes: null }]
      })
    });
    const agg = aggregateQuietReflectionWeek(storage, { now: NOW });
    assert.equal(agg.quietCount, 2);
    assert.equal(agg.quietCountSource, 'practice-days');
    assert.equal(agg.isEmpty, false);
  });

  it('stays calmly empty with no records and invents nothing', () => {
    const agg = aggregateQuietReflectionWeek(memoryStorage(), { now: NOW });
    assert.equal(agg.quietCount, 0);
    assert.equal(agg.quietCountSource, 'none');
    assert.deepEqual(agg.practices, []);
    assert.equal(agg.isEmpty, true);
    const none = aggregateQuietReflectionWeek(null, { now: NOW });
    assert.equal(none.isEmpty, true);
  });

  it('never throws on corrupt JSON in any source', () => {
    const storage = memoryStorage({
      'focus-tiger.journey-log.v1': '{bad',
      'focus-tiger.practice-days.v1': '[not json',
      'focus-tiger.ritual-completions.v1': 'null{',
      'focus-tiger.custom-rituals.v1': '<<<',
      'focus-tiger.inner-mirror.v1': '{oops',
      [QUIET_REFLECTION_STORAGE_KEY]: '{broken'
    });
    const agg = aggregateQuietReflectionWeek(storage, { now: NOW });
    assert.equal(agg.isEmpty, true);
    assert.equal(agg.saved.reflection, '');
    const throwing = {
      getItem() {
        throw new Error('denied');
      }
    };
    assert.equal(aggregateQuietReflectionWeek(throwing, { now: NOW }).isEmpty, true);
  });

  it('ignores impossible calendar timestamps', () => {
    const storage = memoryStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [{ at: '2026-02-30T10:00:00', minutes: 5, arrive: false, reflect: false }]
      })
    });
    assert.equal(aggregateQuietReflectionWeek(storage, { now: new Date(2026, 2, 2) }).sittingCount, 0);
  });

  it('reuses the Inner Mirror weekly review, keeping crisis entries out', () => {
    const entries = [];
    for (let i = 0; i < 3; i += 1) {
      entries.push({
        id: `e${i}`,
        at: local(2026, 12, 28 + i),
        text: 'I felt calm and patient today',
        themes: ['patience'],
        themeStatus: 'active'
      });
    }
    const storage = memoryStorage({
      'focus-tiger.inner-mirror.v1': JSON.stringify({ entries, themeMarks: {}, changeMoments: [] })
    });
    const agg = aggregateQuietReflectionWeek(storage, { now: NOW });
    const direct = buildInnerMirrorWeeklyReview(readInnerMirrorState(storage), { now: NOW });
    assert.deepEqual(agg.innerMirror, direct);
    assert.equal(
      JSON.stringify(agg.innerMirror).includes('I felt calm'),
      false,
      'weekly review never leaks source text'
    );

    const { leaveInnerMirrorEntry } = innerMirrorStoreModule;
    const crisisStorage = memoryStorage();
    const crisis = leaveInnerMirrorEntry(crisisStorage, {
      text: 'I want to kill myself',
      locale: 'en',
      now: NOW.toISOString()
    });
    assert.equal(crisis.ok, false);
    const crisisAgg = aggregateQuietReflectionWeek(crisisStorage, { now: NOW });
    assert.equal(crisisAgg.innerMirror.facts.leftCount, 0);
  });
});

import * as innerMirrorStoreModule from '../innerMirror/innerMirrorStore.js';

describe('quietReflectionStore', () => {
  it('saves and reads the one-line reflection, chips and note to next week per week', () => {
    const storage = memoryStorage();
    const res = saveQuietReflectionWeek(
      storage,
      {
        reflection: '  A slower   week. ',
        noteToNextWeek: 'Be gentle with Monday.',
        chips: ['tired', 'settled', 'not-a-chip', 'settled']
      },
      { now: NOW }
    );
    assert.equal(res.ok, true);
    assert.equal(res.weekKey, '2026-W53');
    const read = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(read.reflection, 'A slower week.');
    assert.equal(read.noteToNextWeek, 'Be gentle with Monday.');
    assert.deepEqual(read.chips, ['settled', 'tired']);

    const nextWeek = readQuietReflectionWeek(storage, { now: new Date(2027, 0, 5) });
    assert.equal(nextWeek.weekKey, '2027-W01');
    assert.equal(nextWeek.reflection, '');
  });

  it('caps lines gently and keeps undefined fields unchanged', () => {
    const storage = memoryStorage();
    saveQuietReflectionWeek(storage, { reflection: 'x'.repeat(300), chips: ['clearer'] }, { now: NOW });
    saveQuietReflectionWeek(storage, { noteToNextWeek: 'hello' }, { now: NOW });
    const read = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(read.reflection.length, QUIET_REFLECTION_LINE_MAX_CHARS);
    assert.deepEqual(read.chips, ['clearer']);
    assert.equal(read.noteToNextWeek, 'hello');
  });

  it('ending without writing keeps earlier saved words', () => {
    const storage = memoryStorage();
    saveQuietReflectionWeek(storage, { noteToNextWeek: 'Rest well.' }, { now: NOW });
    const res = markQuietReflectionEndedWithoutWriting(storage, { now: NOW });
    assert.equal(res.ok, true);
    const read = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(read.noteToNextWeek, 'Rest well.');
    assert.equal(read.endedWithoutWriting, true);
  });

  it('degrades safely on corrupt JSON and unavailable storage', () => {
    const storage = memoryStorage({ [QUIET_REFLECTION_STORAGE_KEY]: '{bad json' });
    assert.equal(readQuietReflectionWeek(storage, { now: NOW }).reflection, '');
    assert.equal(saveQuietReflectionWeek(storage, { reflection: 'ok' }, { now: NOW }).ok, true);
    assert.equal(readQuietReflectionWeek(storage, { now: NOW }).reflection, 'ok');
    const weird = memoryStorage({ [QUIET_REFLECTION_STORAGE_KEY]: JSON.stringify({ weeks: [] }) });
    assert.equal(readQuietReflectionWeek(weird, { now: NOW }).chips.length, 0);
    assert.equal(saveQuietReflectionWeek(null, { reflection: 'x' }, { now: NOW }).ok, false);
    const denied = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      }
    };
    assert.equal(saveQuietReflectionWeek(denied, { reflection: 'x' }, { now: NOW }).ok, false);
  });
});
