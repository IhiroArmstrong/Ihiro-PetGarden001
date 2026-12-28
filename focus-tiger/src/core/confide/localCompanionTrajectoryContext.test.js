/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Practice-connected companionship (knife A): practice trajectory lines in the
// local companion context. Existing assertions in localCompanionContext.test.js
// stay untouched.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  collectLocalCompanionContextLines,
  collectLocalCompanionTrajectoryLines,
  localCompanionDaypart,
  LOCAL_COMPANION_CONTEXT_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS
} from './localCompanionContext.js';
import { appendGrowthJournalEntry } from '../growthJournal/growthJournalStore.js';
import { buildCompanionL2Prompt } from '../../../desktop/companion/l2Persona.js';

const JOURNEY = 'focus-tiger.journey-log.v1';
const DAYS = 'focus-tiger.practice-days.v1';
const LAST_KIND = 'focus-tiger.last-home-practice.v1';
const RITUALS = 'focus-tiger.custom-rituals.v1';
const ORIENT = 'focus-tiger.cold-start-goal-choice.v1';

// Local-time clock so daypart and relative days are timezone independent.
const NOW = new Date(2026, 11, 28, 20, 30, 0);
const localIso = (y, m, d, h = 9) => new Date(y, m, d, h, 0, 0).toISOString();

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function trajectoryStorage() {
  return memoryStorage({
    [JOURNEY]: JSON.stringify({
      entries: [
        { at: localIso(2026, 11, 20), minutes: 5, arrive: true, reflect: false },
        { at: localIso(2026, 11, 27, 7), minutes: 10, arrive: true, reflect: true }
      ]
    }),
    [LAST_KIND]: JSON.stringify({ kind: 'ground-exercise' }),
    [RITUALS]: JSON.stringify({
      v: 1,
      rituals: [
        { id: 'a', title: 'Morning Tea Pause', createdAt: localIso(2026, 11, 1), lastUsedAt: localIso(2026, 11, 10), useCount: 2 },
        { id: 'b', title: 'Weekend Stillness', createdAt: localIso(2026, 11, 1), lastUsedAt: localIso(2026, 11, 27), useCount: 4 },
        { id: 'c', title: 'Never Practised', createdAt: localIso(2026, 11, 26) }
      ]
    })
  });
}

const isTrajectory = (l) =>
  /^(Most recent completed practice|Returning after|Most recent practice day|Personal ritual they completed most recently|Current local time of day):/.test(l);

describe('practice trajectory in the local companion context', () => {
  it('adds 2–3 terse lines: last practice type/duration/relative time, ritual, daypart', () => {
    const lines = collectLocalCompanionContextLines(trajectoryStorage(), NOW);
    assert.deepEqual(lines, [
      'Most recent completed practice: 10-minute grounding exercise, yesterday',
      'Personal ritual they completed most recently: Weekend Stillness',
      'Current local time of day: evening'
    ]);
  });

  it('reaches the L2 prompt as local context', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'Today felt heavy.',
      locale: 'en',
      localCompanionContext: collectLocalCompanionContextLines(trajectoryStorage(), NOW)
    });
    assert.match(prompt, /Most recent completed practice: 10-minute grounding exercise, yesterday/);
    assert.match(prompt, /Personal ritual they completed most recently: Weekend Stillness/);
    assert.match(prompt, /Current local time of day: evening/);
  });

  it('omits the type when no last home practice kind is stored (never assumes sit)', () => {
    const storage = trajectoryStorage();
    storage.removeItem(LAST_KIND);
    const lines = collectLocalCompanionContextLines(storage, NOW);
    assert.equal(lines[0], 'Most recent completed practice: 10-minute practice, yesterday');
    storage.setItem(LAST_KIND, JSON.stringify({ kind: 'not-a-kind' }));
    assert.equal(
      collectLocalCompanionContextLines(storage, NOW)[0],
      'Most recent completed practice: 10-minute practice, yesterday'
    );
  });

  it('reads a return visit after a longer absence', () => {
    const storage = memoryStorage({
      [JOURNEY]: JSON.stringify({ entries: [{ at: localIso(2026, 11, 16), minutes: 3 }] })
    });
    assert.deepEqual(collectLocalCompanionContextLines(storage, NOW), [
      'Returning after 12 days; last completed practice: 3-minute practice, 12 days ago',
      'Current local time of day: evening'
    ]);
  });

  it('falls back to the last practice day when the Journey Log is empty', () => {
    const recent = memoryStorage({
      [DAYS]: JSON.stringify({ days: ['2026-12-20', { date: '2026-12-28', totalMinutes: 5 }] })
    });
    assert.deepEqual(collectLocalCompanionContextLines(recent, NOW), [
      'Most recent practice day: today',
      'Current local time of day: evening'
    ]);
    const away = memoryStorage({ [DAYS]: JSON.stringify({ days: [{ date: '2026-12-10', totalMinutes: null }] }) });
    assert.deepEqual(collectLocalCompanionContextLines(away, NOW), [
      'Returning after 18 days; last practice day was 18 days ago',
      'Current local time of day: evening'
    ]);
  });

  it('a ritual alone still yields the ritual line plus the daypart', () => {
    const storage = memoryStorage({
      [RITUALS]: JSON.stringify({ rituals: [{ id: 'b', title: 'Weekend Stillness', lastUsedAt: localIso(2026, 11, 27) }] })
    });
    assert.deepEqual(collectLocalCompanionContextLines(storage, NOW), [
      'Personal ritual they completed most recently: Weekend Stillness',
      'Current local time of day: evening'
    ]);
  });

  it('rituals that were saved but never completed add nothing', () => {
    const storage = memoryStorage({
      [RITUALS]: JSON.stringify({ rituals: [{ id: 'c', title: 'Never Practised', updatedAt: localIso(2026, 11, 26) }] })
    });
    assert.deepEqual(collectLocalCompanionContextLines(storage, NOW), []);
  });

  it('no practice history: silently omitted, no invented trajectory, no lone daypart', () => {
    assert.deepEqual(collectLocalCompanionContextLines(memoryStorage(), NOW), []);
    assert.deepEqual(collectLocalCompanionContextLines(memoryStorage({ [ORIENT]: 'breath' }), NOW), [
      'Orientation they chose at the start: resetting between moments'
    ]);
    assert.deepEqual(collectLocalCompanionTrajectoryLines(memoryStorage(), NOW), []);
    // A stored last kind alone is not a completed practice record.
    assert.deepEqual(collectLocalCompanionContextLines(memoryStorage({ [LAST_KIND]: JSON.stringify({ kind: 'sit' }) }), NOW), []);
  });

  it('single-argument call stays backward compatible', () => {
    const lines = collectLocalCompanionContextLines(trajectoryStorage());
    assert.equal(lines.filter(isTrajectory).length, 3);
    assert.ok(lines.some((l) => l.startsWith('Most recent completed practice: 10-minute grounding exercise')));
  });

  it('sits after the records and before the orientation background', () => {
    const storage = trajectoryStorage();
    appendGrowthJournalEntry(storage, { text: 'A quiet note.', source: 'thought-drop', at: '2026-12-20T10:00:00.000Z' });
    storage.setItem(ORIENT, 'breath');
    const lines = collectLocalCompanionContextLines(storage, NOW);
    assert.equal(lines[0], 'Journal note they wrote: A quiet note.');
    assert.equal(lines[lines.length - 1], 'Orientation they chose at the start: resetting between moments');
    assert.deepEqual(lines.slice(1, 4).map(isTrajectory), [true, true, true]);
  });

  it('daypart boundaries follow the local clock', () => {
    const at = (h) => localCompanionDaypart(new Date(2026, 11, 28, h, 0, 0));
    assert.equal(at(3), 'night');
    assert.equal(at(5), 'morning');
    assert.equal(at(10), 'morning');
    assert.equal(at(11), 'midday');
    assert.equal(at(16), 'midday');
    assert.equal(at(17), 'evening');
    assert.equal(at(21), 'evening');
    assert.equal(at(22), 'night');
    assert.equal(at(23), 'night');
  });

  it('keeps the 12-line / 160-char / 1200-char hard budget and keeps the trajectory', () => {
    const storage = trajectoryStorage();
    for (let i = 0; i < 8; i += 1) {
      appendGrowthJournalEntry(storage, { text: `journal ${i} ` + 'x'.repeat(300), source: 'confide', at: `2026-12-1${i}T10:00:00.000Z` });
      appendGrowthJournalEntry(storage, { text: `diary ${i} ` + 'y'.repeat(300), source: 'diary', at: `2026-12-1${i}T11:00:00.000Z` });
    }
    storage.setItem(ORIENT, 'confide');
    storage.setItem(
      RITUALS,
      JSON.stringify({ rituals: [{ id: 'long', title: 'R'.repeat(200), lastUsedAt: localIso(2026, 11, 27) }] })
    );
    const lines = collectLocalCompanionContextLines(storage, NOW);
    assert.ok(lines.length <= LOCAL_COMPANION_CONTEXT_MAX_LINES);
    for (const line of lines) assert.ok(line.length <= LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS, line);
    assert.ok(lines.reduce((n, l) => n + l.length, 0) <= LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS);
    assert.equal(lines.filter(isTrajectory).length, 3, lines.join('\n'));
  });

  it('corrupt JSON, odd shapes, null and throwing storage never throw', () => {
    const corrupt = memoryStorage({
      [JOURNEY]: '{not json',
      [DAYS]: '[[[',
      [LAST_KIND]: 'nope',
      [RITUALS]: '{"rituals": "x"}'
    });
    assert.deepEqual(collectLocalCompanionContextLines(corrupt, NOW), []);
    const odd = memoryStorage({
      [JOURNEY]: JSON.stringify({ entries: [null, 5, { at: 'bad', minutes: 4 }, { at: localIso(2026, 11, 27), minutes: -2 }, { at: localIso(2027, 5, 1), minutes: 5 }] }),
      [DAYS]: JSON.stringify({ days: ['2026-02-30', 7, { date: null }] }),
      [RITUALS]: JSON.stringify({ rituals: [null, { title: 4, lastUsedAt: 'bad' }, { title: '   ', lastUsedAt: localIso(2026, 11, 1) }] })
    });
    assert.doesNotThrow(() => collectLocalCompanionContextLines(odd, NOW));
    assert.deepEqual(collectLocalCompanionContextLines(odd, NOW), []);
    assert.deepEqual(collectLocalCompanionContextLines(null, NOW), []);
    const throwing = { getItem: () => { throw new Error('blocked'); } };
    assert.deepEqual(collectLocalCompanionContextLines(throwing, NOW), []);
    assert.doesNotThrow(() => collectLocalCompanionContextLines(trajectoryStorage(), 'not a date'));
  });

  it('reading never rewrites stored records', () => {
    const storage = trajectoryStorage();
    const before = [JOURNEY, LAST_KIND, RITUALS].map((k) => storage.getItem(k));
    collectLocalCompanionContextLines(storage, NOW);
    assert.deepEqual([JOURNEY, LAST_KIND, RITUALS].map((k) => storage.getItem(k)), before);
  });
});
