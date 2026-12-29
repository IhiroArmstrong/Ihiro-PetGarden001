/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INNER_CAPABILITY_CATALOG,
  INNER_CAPABILITY_IDS,
  INNER_CAPABILITY_STORAGE_KEY,
  collectInnerCapabilityLines,
  evaluateInnerCapabilityCandidates,
  getInnerCapabilityCandidate,
  noteInnerCapabilityPromptShown,
  dismissInnerCapabilityCandidate,
  confirmInnerCapabilityMoment,
  recordConfirmedCapabilityMoment,
  listInnerCapabilityTimeline,
  getInnerCapabilityState,
  deleteInnerCapabilityMoment,
  clearInnerCapabilityState,
  resolveInnerCapabilityCooldownDays
} from './index.js';
import { GROWTH_JOURNEY_STAGES } from '../growthJourneyStage.js';
import { GROWTH_JOURNAL_STORAGE_KEY } from '../growthJournal/growthJournalStore.js';
import { QUIET_REFLECTION_STORAGE_KEY } from '../quietReflection/quietReflectionStore.js';
import { INNER_MIRROR_STORAGE_KEY } from '../innerMirror/innerMirrorStore.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';
import { LOCAL_BACKUP_RESET_ONLY_KEYS } from '../practiceBackup/localBackupStorageRegistry.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const NOW = '2026-12-29T12:00:00.000Z';

function daysBefore(days, base = NOW) {
  return new Date(Date.parse(base) - days * 86400000).toISOString();
}

function journal(rows) {
  return JSON.stringify({ entries: rows });
}

function pairStorage(spanDays, extra = {}) {
  return memoryStorage({
    [GROWTH_JOURNAL_STORAGE_KEY]: journal([
      { at: daysBefore(spanDays), source: 'diary', text: 'I noticed my shoulders were tight.' },
      { at: daysBefore(0), source: 'thought-drop', text: 'I noticed I paused before replying.' }
    ]),
    ...extra
  });
}

test('catalog: five capabilities, no gamified fields, echoes the five journey stages', () => {
  assert.deepEqual(
    INNER_CAPABILITY_CATALOG.map((c) => c.name),
    ['Awareness', 'Emotional Balance', 'Mental Clarity', 'Self-Regulation', 'Presence']
  );
  assert.deepEqual([...INNER_CAPABILITY_IDS], [
    'awareness',
    'emotional_balance',
    'mental_clarity',
    'self_regulation',
    'presence'
  ]);
  assert.deepEqual(
    INNER_CAPABILITY_CATALOG.map((c) => c.stageEcho),
    [...GROWTH_JOURNEY_STAGES]
  );
  const banned = /score|xp|experience|level|progress|percent|points|streak|badge|unlock/i;
  for (const row of INNER_CAPABILITY_CATALOG) {
    assert.deepEqual(Object.keys(row).sort(), ['id', 'name', 'stageEcho']);
    for (const key of Object.keys(row)) assert.doesNotMatch(key, banned);
  }
  for (const file of fs.readdirSync(HERE).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
    const src = fs.readFileSync(path.join(HERE, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /\b(xp|score|level|progressPercent|points|streak|badge)\s*[:=]/i, file);
  }
});

test('iron rule: heavy practice counts and minutes alone never create candidates or moments', () => {
  const storage = memoryStorage();
  const stats = { sessionCount: 100, days: 30, streak: 30, totalMinutes: 3000 };
  const evaluated = evaluateInnerCapabilityCandidates(storage, { now: NOW, ...stats, stats });
  assert.deepEqual(evaluated.candidates, []);
  assert.equal(getInnerCapabilityCandidate(storage, { now: NOW, ...stats }), null);

  for (const input of [
    { ...stats },
    { ...stats, confirmed: true },
    { ...stats, confirmed: true, capabilityId: 'presence' },
    { ...stats, confirmed: true, capabilityId: 'presence', origin: 'self_check' },
    { ...stats, confirmed: true, capabilityId: 'presence', origin: 'paired_quotes' },
    { ...stats, confirmed: true, capabilityId: 'awareness', origin: 'stats' }
  ]) {
    const res = confirmInnerCapabilityMoment(storage, input, { now: NOW });
    assert.equal(res.ok, false, JSON.stringify(input));
  }
  assert.deepEqual(listInnerCapabilityTimeline(storage), []);
  assert.equal(storage.getItem(INNER_CAPABILITY_STORAGE_KEY), null);
});

test('read-only aggregation across the four stores, sources untouched', () => {
  const seed = {
    [GROWTH_JOURNAL_STORAGE_KEY]: journal([
      { at: daysBefore(20), source: 'diary', text: 'Daily noticing line.' },
      { at: daysBefore(18), source: 'thought-drop', text: 'Thought drop line.' },
      { at: daysBefore(17), source: 'confide', text: 'Confide line.' }
    ]),
    [QUIET_REFLECTION_STORAGE_KEY]: JSON.stringify({
      version: 1,
      weeks: {
        '2026-W50': {
          reflection: 'Quiet reflection line.',
          noteToNextWeek: 'Note to next week.',
          chips: ['settled'],
          endedWithoutWriting: false,
          updatedAt: daysBefore(16)
        }
      }
    }),
    [INNER_MIRROR_STORAGE_KEY]: JSON.stringify({
      entries: [{ id: 'im-1', at: daysBefore(15), text: 'Inner mirror line.', themes: [], themeStatus: 'active' }],
      themeMarks: {},
      changeMoments: [{ id: 'cm-1', at: daysBefore(14), text: 'Change moment line.' }]
    })
  };
  const storage = memoryStorage(seed);
  const before = JSON.stringify([...storage.map.entries()]);
  const { lines } = collectInnerCapabilityLines(storage);
  assert.equal(JSON.stringify([...storage.map.entries()]), before);
  const bySource = {};
  for (const line of lines) bySource[line.source] = (bySource[line.source] || 0) + 1;
  assert.deepEqual(bySource, {
    daily_noticing: 1,
    thought_drop: 2,
    quiet_reflection: 2,
    inner_mirror: 2
  });
  assert.deepEqual(
    lines.map((l) => l.text),
    [
      'Daily noticing line.',
      'Thought drop line.',
      'Confide line.',
      'Note to next week.',
      'Quiet reflection line.',
      'Inner mirror line.',
      'Change moment line.'
    ]
  );
});

test('crisis lines are excluded via innerMirrorCrisis, and no second crisis list exists', () => {
  const storage = memoryStorage({
    [GROWTH_JOURNAL_STORAGE_KEY]: journal([
      { at: daysBefore(20), source: 'diary', text: 'I noticed I want to die.' },
      { at: daysBefore(19), source: 'confide', text: '死にたい' },
      { at: daysBefore(18), source: 'diary', text: '我想死，也注意到了。' },
      { at: daysBefore(0), source: 'diary', text: 'I noticed I paused.' }
    ]),
    [INNER_MIRROR_STORAGE_KEY]: JSON.stringify({
      entries: [
        { id: 'v', at: daysBefore(21), text: 'I noticed something.', themes: [], themeStatus: 'void' }
      ],
      themeMarks: {},
      changeMoments: []
    })
  });
  const { lines, excludedCrisisCount } = collectInnerCapabilityLines(storage);
  assert.equal(excludedCrisisCount, 3);
  assert.deepEqual(lines.map((l) => l.text), ['I noticed I paused.']);
  assert.deepEqual(evaluateInnerCapabilityCandidates(storage, { now: NOW }).candidates, []);

  const sources = fs.readFileSync(path.join(HERE, 'innerCapabilitySources.js'), 'utf8');
  assert.match(sources, /import \{ isInnerMirrorCrisis \} from '\.\.\/innerMirror\/innerMirrorCrisis\.js'/);
  for (const file of fs.readdirSync(HERE).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
    const src = fs.readFileSync(path.join(HERE, file), 'utf8');
    assert.doesNotMatch(src, /want to die|kill myself|死にたい|想死|suicide/i, file);
  }

  const crisisSelf = confirmInnerCapabilityMoment(
    storage,
    { origin: 'self_check', capabilityId: 'awareness', confirmed: true, userInitiated: true, text: 'I want to die' },
    { now: NOW }
  );
  assert.deepEqual(crisisSelf, { ok: false, reason: 'crisis' });
});

test('pair window boundaries: 13 no, 14 yes, 30 yes, 31 no', () => {
  for (const [span, expected] of [[13, 0], [14, 1], [30, 1], [31, 0]]) {
    const storage = pairStorage(span);
    const { candidates } = evaluateInnerCapabilityCandidates(storage, { now: NOW });
    const awareness = candidates.filter((c) => c.capabilityId === 'awareness');
    assert.equal(awareness.length, expected, `span ${span}`);
    if (expected) {
      assert.equal(awareness[0].spanDays, span);
      assert.equal(awareness[0].earlier.text, 'I noticed my shoulders were tight.');
      assert.equal(awareness[0].recent.text, 'I noticed I paused before replying.');
    }
  }
});

test('evaluation is pure and confirmation writes the pair only when explicit', () => {
  const storage = pairStorage(20);
  const candidate = getInnerCapabilityCandidate(storage, { now: NOW });
  assert.equal(candidate.capabilityId, 'awareness');
  assert.equal(storage.getItem(INNER_CAPABILITY_STORAGE_KEY), null);

  const notConfirmed = confirmInnerCapabilityMoment(
    storage,
    { origin: 'paired_quotes', capabilityId: 'awareness' },
    { now: NOW }
  );
  assert.equal(notConfirmed.ok, false);
  assert.equal(storage.getItem(INNER_CAPABILITY_STORAGE_KEY), null);

  const forged = confirmInnerCapabilityMoment(
    storage,
    {
      origin: 'paired_quotes',
      capabilityId: 'awareness',
      confirmed: true,
      earlier: { text: 'made up', at: daysBefore(20) }
    },
    { now: NOW }
  );
  assert.equal(forged.reason, 'pair-mismatch');

  const ok = confirmInnerCapabilityMoment(
    storage,
    { origin: 'paired_quotes', capabilityId: 'awareness', confirmed: true, candidateId: candidate.id },
    { now: NOW }
  );
  assert.equal(ok.ok, true);
  const timeline = listInnerCapabilityTimeline(storage);
  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].origin, 'paired_quotes');
  assert.equal(timeline[0].earlier.text, 'I noticed my shoulders were tight.');
  assert.equal(timeline[0].recent.at, daysBefore(0));
});

test('self-check confirmation requires the user to start it; optional own words kept', () => {
  const storage = memoryStorage();
  const res = confirmInnerCapabilityMoment(
    storage,
    {
      origin: 'self_check',
      capabilityId: 'presence',
      confirmed: true,
      userInitiated: true,
      text: 'I felt here, in this moment.'
    },
    { now: NOW }
  );
  assert.equal(res.ok, true);
  assert.equal(recordConfirmedCapabilityMoment, confirmInnerCapabilityMoment);
  const rows = listInnerCapabilityTimeline(storage, { capabilityId: 'presence' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, 'I felt here, in this moment.');
  assert.deepEqual(listInnerCapabilityTimeline(storage, { capabilityId: 'awareness' }), []);
});

test('dismiss writes no moment but starts cooldown; cooldown expires after its days', () => {
  const storage = pairStorage(20);
  const dismissed = dismissInnerCapabilityCandidate(storage, { capabilityId: 'awareness', now: daysBefore(6) });
  assert.equal(dismissed.recorded, false);
  assert.deepEqual(listInnerCapabilityTimeline(storage), []);
  const cooling = evaluateInnerCapabilityCandidates(storage, { now: NOW });
  assert.deepEqual(cooling.candidates, []);
  assert.equal(cooling.suppressedByCooldown, true);

  const later = evaluateInnerCapabilityCandidates(storage, { now: daysBefore(6 - 14) });
  assert.equal(later.candidates.length >= 1, true);

  const seven = pairStorage(20);
  dismissInnerCapabilityCandidate(seven, { now: daysBefore(7) });
  assert.equal(evaluateInnerCapabilityCandidates(seven, { now: NOW, cooldownDays: 7 }).candidates.length >= 1, true);
  // A requested cooldown below 7 days is raised to the 7-day floor.
  dismissInnerCapabilityCandidate(seven, { now: daysBefore(6) });
  assert.equal(evaluateInnerCapabilityCandidates(seven, { now: NOW, cooldownDays: 3 }).candidates.length, 0);
  assert.equal(resolveInnerCapabilityCooldownDays(1), 7);
  assert.equal(resolveInnerCapabilityCooldownDays(99), 14);
});

test('shown prompt and confirmation both start the cooldown', () => {
  const shown = pairStorage(20);
  noteInnerCapabilityPromptShown(shown, { capabilityId: 'awareness', now: daysBefore(2) });
  assert.deepEqual(evaluateInnerCapabilityCandidates(shown, { now: NOW }).candidates, []);
  assert.deepEqual(listInnerCapabilityTimeline(shown), []);

  const confirmed = pairStorage(20);
  confirmInnerCapabilityMoment(
    confirmed,
    { origin: 'paired_quotes', capabilityId: 'awareness', confirmed: true },
    { now: daysBefore(1) }
  );
  assert.deepEqual(evaluateInnerCapabilityCandidates(confirmed, { now: NOW }).candidates, []);
});

test('persistence, corrupt JSON, delete one, clear all', () => {
  const storage = memoryStorage({ [INNER_CAPABILITY_STORAGE_KEY]: '{not json' });
  assert.deepEqual(getInnerCapabilityState(storage).timeline, []);

  const a = confirmInnerCapabilityMoment(
    storage,
    { origin: 'self_check', capabilityId: 'mental_clarity', confirmed: true, userInitiated: true },
    { now: daysBefore(3) }
  );
  const b = confirmInnerCapabilityMoment(
    storage,
    { origin: 'self_check', capabilityId: 'self_regulation', confirmed: true, userInitiated: true },
    { now: NOW }
  );
  assert.equal(a.ok && b.ok, true);
  const reloaded = JSON.parse(storage.getItem(INNER_CAPABILITY_STORAGE_KEY));
  assert.equal(reloaded.timeline.length, 2);

  assert.equal(deleteInnerCapabilityMoment(storage, a.moment.id).ok, true);
  assert.equal(deleteInnerCapabilityMoment(storage, 'nope').ok, false);
  assert.deepEqual(listInnerCapabilityTimeline(storage).map((r) => r.capabilityId), ['self_regulation']);

  assert.equal(clearInnerCapabilityState(storage).ok, true);
  assert.equal(storage.getItem(INNER_CAPABILITY_STORAGE_KEY), null);
  assert.deepEqual(listInnerCapabilityTimeline(storage), []);
});

test('storage key registered on reset whitelist and reset-only backup tier', () => {
  assert.equal(INNER_CAPABILITY_STORAGE_KEY, 'focus-tiger.inner-capability.v1');
  assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(INNER_CAPABILITY_STORAGE_KEY));
  assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(INNER_CAPABILITY_STORAGE_KEY));
});
