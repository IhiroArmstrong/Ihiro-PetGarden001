/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  collectLocalCompanionContextLines,
  sanitizeLocalCompanionContextLines,
  LOCAL_COMPANION_CONTEXT_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS
} from './localCompanionContext.js';
import {
  GROWTH_JOURNAL_STORAGE_KEY,
  GROWTH_JOURNAL_MAY_ENTER_GENERATION,
  appendGrowthJournalEntry,
  clearGrowthJournalEntries
} from '../growthJournal/growthJournalStore.js';
import {
  INNER_MIRROR_STORAGE_KEY,
  INNER_MIRROR_MAY_ENTER_GENERATION
} from '../innerMirror/innerMirrorStore.js';
import { GROWTH_STATE_STORAGE_KEY } from '../growthState/growthStateStore.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  writeGrowthJourneyFocusStage
} from '../growthJourneyStage.js';
import { buildCompanionL2Prompt } from '../../../desktop/companion/l2Persona.js';

const here = dirname(fileURLToPath(import.meta.url));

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

function seededStorage() {
  const storage = memoryStorage();
  appendGrowthJournalEntry(storage, {
    text: 'I want to be kinder to myself after work.',
    source: 'thought-drop',
    at: '2026-12-20T10:00:00.000Z'
  });
  appendGrowthJournalEntry(storage, {
    text: 'Noticed my shoulders soften during the sit.',
    source: 'diary',
    at: '2026-12-21T10:00:00.000Z'
  });
  storage.setItem(
    INNER_MIRROR_STORAGE_KEY,
    JSON.stringify({
      entries: [
        {
          id: 'im-1',
          at: '2026-12-21T11:00:00.000Z',
          text: 'I kept checking my phone.',
          themes: ['rush'],
          themeStatus: 'active'
        }
      ],
      themeMarks: {},
      changeMoments: [{ at: '2026-12-22T11:00:00.000Z', text: 'I paused before replying.' }]
    })
  );
  storage.setItem(
    GROWTH_STATE_STORAGE_KEY,
    JSON.stringify({
      v: 1,
      goalsConsentAt: 1,
      goals: [
        { id: 'g1', text: 'Sit for ten quiet minutes', status: 'active', createdAt: 1 },
        { id: 'g2', text: 'Old finished goal', status: 'done', createdAt: 1, completedAt: 2 }
      ],
      derivedSuppress: { adaptation: false }
    })
  );
  writeGrowthJourneyFocusStage(storage, 'integrated');
  return storage;
}

describe('local companion context aggregation', () => {
  it('legacy generation red lines are lifted', () => {
    assert.equal(GROWTH_JOURNAL_MAY_ENTER_GENERATION, true);
    assert.equal(INNER_MIRROR_MAY_ENTER_GENERATION, true);
  });

  it('aggregates journal, daily noticing, Inner Mirror, goals and Your Focus', () => {
    const lines = collectLocalCompanionContextLines(seededStorage());
    const joined = lines.join('\n');
    assert.match(joined, /Journal note they wrote: I want to be kinder to myself after work\./);
    assert.match(joined, /Daily noticing: Noticed my shoulders soften during the sit\./);
    assert.match(joined, /Inner Mirror note: I kept checking my phone\./);
    assert.match(joined, /Change they marked in Inner Mirror: I paused before replying\./);
    assert.match(joined, /Inner Mirror themes they kept: rush/);
    assert.match(joined, /What they want to practice: Sit for ten quiet minutes/);
    assert.doesNotMatch(joined, /Old finished goal/);
    assert.match(joined, /Your Focus they chose: Integrated/);
    assert.equal(
      lines.filter((l) => l.startsWith('Daily noticing')).length,
      1,
      'diary rows are not duplicated as journal notes'
    );
  });

  it('returns an empty list for empty, null or throwing storage', () => {
    assert.deepEqual(collectLocalCompanionContextLines(memoryStorage()), []);
    assert.deepEqual(collectLocalCompanionContextLines(null), []);
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      }
    };
    assert.deepEqual(collectLocalCompanionContextLines(throwing), []);
    const corrupt = memoryStorage({
      [GROWTH_JOURNAL_STORAGE_KEY]: '{not json',
      [INNER_MIRROR_STORAGE_KEY]: '[[[',
      [GROWTH_STATE_STORAGE_KEY]: 'nope',
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY]: '???'
    });
    assert.deepEqual(collectLocalCompanionContextLines(corrupt), []);
  });

  it('deleted records disappear from the next summary', () => {
    const storage = seededStorage();
    assert.ok(collectLocalCompanionContextLines(storage).length > 0);
    clearGrowthJournalEntries(storage);
    storage.removeItem(INNER_MIRROR_STORAGE_KEY);
    storage.removeItem(GROWTH_STATE_STORAGE_KEY);
    writeGrowthJourneyFocusStage(storage, null);
    assert.deepEqual(collectLocalCompanionContextLines(storage), []);
  });

  it('caps item counts and text length', () => {
    const storage = memoryStorage();
    for (let i = 0; i < 8; i += 1) {
      appendGrowthJournalEntry(storage, {
        text: `journal ${i} ` + 'x'.repeat(400),
        source: 'confide',
        at: `2026-12-1${i}T10:00:00.000Z`
      });
      appendGrowthJournalEntry(storage, {
        text: `diary ${i}`,
        source: 'diary',
        at: `2026-12-1${i}T11:00:00.000Z`
      });
    }
    const lines = collectLocalCompanionContextLines(storage);
    assert.equal(lines.filter((l) => l.startsWith('Journal note')).length, 3);
    assert.equal(lines.filter((l) => l.startsWith('Daily noticing')).length, 3);
    assert.ok(lines.some((l) => l.startsWith('Journal note they wrote: journal 7')));
    for (const line of lines) {
      assert.ok(line.length <= LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS);
    }
  });

  it('sanitizes IPC payloads defensively', () => {
    assert.deepEqual(sanitizeLocalCompanionContextLines(undefined), []);
    assert.deepEqual(sanitizeLocalCompanionContextLines('Journal: x'), []);
    assert.deepEqual(sanitizeLocalCompanionContextLines({ a: 1 }), []);
    assert.deepEqual(
      sanitizeLocalCompanionContextLines([null, 4, '', '  a\u0000\nb  ', 'c']),
      ['a b', 'c']
    );
    const many = Array.from({ length: 40 }, (_, i) => `line ${i}`);
    assert.equal(
      sanitizeLocalCompanionContextLines(many).length,
      LOCAL_COMPANION_CONTEXT_MAX_LINES
    );
    const long = Array.from({ length: 12 }, () => 'y'.repeat(400));
    const capped = sanitizeLocalCompanionContextLines(long);
    const total = capped.reduce((n, l) => n + l.length, 0);
    assert.ok(total <= LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS);
    for (const line of capped) {
      assert.ok(line.length <= LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS);
    }
  });
});

describe('local companion context in the L2 prompt', () => {
  it('injects the bounded local context when present', () => {
    const lines = collectLocalCompanionContextLines(seededStorage());
    const prompt = buildCompanionL2Prompt({
      text: 'Today felt heavy.',
      locale: 'en',
      localCompanionContext: lines
    });
    assert.match(prompt, /What they have noted or chosen on this device/);
    assert.match(prompt, /Journal note they wrote: I want to be kinder/);
    assert.match(prompt, /Daily noticing: Noticed my shoulders/);
    assert.match(prompt, /Your Focus they chose: Integrated/);
    assert.match(prompt, /do not diagnose/);
    assert.match(prompt, /User: Today felt heavy\./);
  });

  it('omits the block when context is empty or malformed', () => {
    for (const localCompanionContext of [undefined, [], 'oops', [null, '']]) {
      const prompt = buildCompanionL2Prompt({
        text: 'Hello',
        locale: 'en',
        localCompanionContext
      });
      assert.doesNotMatch(prompt, /What they have noted or chosen on this device/);
    }
    const base = buildCompanionL2Prompt({ text: 'Hello', locale: 'en' });
    const empty = buildCompanionL2Prompt({
      text: 'Hello',
      locale: 'en',
      localCompanionContext: []
    });
    assert.equal(base, empty);
  });

  it('renderer, runtime and persona wire the context without a consent dialog', () => {
    const ui = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');
    assert.match(ui, /localCompanionContext: collectLocalCompanionContextLines\(/);
    const runtime = readFileSync(
      join(here, '../../../desktop/companion/l1Runtime.js'),
      'utf8'
    );
    assert.match(
      runtime,
      /localCompanionContext: sanitizeLocalCompanionContextLines\(\s*payload\.localCompanionContext\s*\)/
    );
    const feed = readFileSync(join(here, 'localCompanionContext.js'), 'utf8');
    assert.doesNotMatch(feed, /confirm\(|showModal|Consent\(/);
    const persona = readFileSync(
      join(here, '../../../desktop/companion/l2Persona.js'),
      'utf8'
    );
    assert.match(persona, /localContextBlock,/);
  });
});

describe('#2606 orientation in the local companion context', () => {
  const KEY = 'focus-tiger.cold-start-goal-choice.v1';
  const PHRASES = {
    'study-work': 'Orientation they chose at the start: focus without the noise',
    breath: 'Orientation they chose at the start: resetting between moments',
    mindfulness: 'Orientation they chose at the start: going deeper into stillness',
    confide: 'Orientation they chose at the start: a quiet place for their thoughts'
  };

  it('adds one gentle background line for each saved D1–D4 orientation', () => {
    for (const [id, line] of Object.entries(PHRASES)) {
      const storage = memoryStorage({ [KEY]: id });
      assert.deepEqual(collectLocalCompanionContextLines(storage), [line]);
      assert.equal(storage.getItem(KEY), id, 'read does not rewrite the choice');
    }
  });

  it('browse, D5, empty and corrupt values add nothing and are left untouched', () => {
    for (const raw of ['browse', 'growth-journey', 'focus', 'calm', '', '{"choice":"breath"}', '???']) {
      const storage = memoryStorage({ [KEY]: raw });
      assert.deepEqual(collectLocalCompanionContextLines(storage), [], raw);
      assert.equal(storage.getItem(KEY), raw);
    }
    const throwing = {
      getItem: (k) => {
        if (k === KEY) throw new Error('blocked');
        return null;
      }
    };
    assert.deepEqual(collectLocalCompanionContextLines(throwing), []);
  });

  it('coexists with authorized goals without overwriting or duplicating them', () => {
    const storage = seededStorage();
    storage.setItem(KEY, 'breath');
    const lines = collectLocalCompanionContextLines(storage);
    const joined = lines.join('\n');
    assert.match(joined, /What they want to practice: Sit for ten quiet minutes/);
    assert.match(joined, /Your Focus they chose: Integrated/);
    assert.equal(lines.filter((l) => l === PHRASES.breath).length, 1);
    assert.equal(lines[lines.length - 1], PHRASES.breath, 'orientation is background, after the records');

    const dup = memoryStorage({ [KEY]: 'mindfulness' });
    dup.setItem(
      GROWTH_STATE_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        goalsConsentAt: 1,
        goals: [{ id: 'g1', text: 'Going deeper into stillness each evening', status: 'active', createdAt: 1 }],
        derivedSuppress: { adaptation: false }
      })
    );
    const dupLines = collectLocalCompanionContextLines(dup);
    assert.ok(dupLines.some((l) => l.startsWith('What they want to practice: Going deeper into stillness')));
    assert.equal(dupLines.some((l) => l.startsWith('Orientation they chose')), false);
  });
});
