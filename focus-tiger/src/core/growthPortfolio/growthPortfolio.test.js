/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregateGrowthPortfolio,
  clearPortfolioSelection,
  createPortfolioSelection,
  getSelectedPortfolioItems,
  isGrowthPortfolioCrisisEntry,
  prunePortfolioSelection,
  resolveGrowthPortfolioRange,
  selectAllPortfolioItems,
  togglePortfolioItem
} from './index.js';

const here = dirname(fileURLToPath(import.meta.url));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const calls = { set: 0, remove: 0 };
  return {
    calls,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { calls.set += 1; map.set(k, String(v)); },
    removeItem: (k) => { calls.remove += 1; map.delete(k); },
    snapshot: () => JSON.stringify([...map.entries()].sort())
  };
}

const NOW = new Date(2026, 10, 15, 12, 0, 0); // 2026-11-15 local
const iso = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString();

test('time ranges: last 30 days, this season (quarter), this year', () => {
  const last = resolveGrowthPortfolioRange('last30Days', NOW);
  assert.equal(last.endMs - last.startMs, 30 * 24 * 3600 * 1000);
  const season = resolveGrowthPortfolioRange('thisSeason', NOW);
  assert.equal(season.startMs, new Date(2026, 9, 1).getTime());
  const year = resolveGrowthPortfolioRange('thisYear', NOW);
  assert.equal(year.startMs, new Date(2026, 0, 1).getTime());
  assert.equal(resolveGrowthPortfolioRange('bogus', NOW).range, 'last30Days');
  const q1 = resolveGrowthPortfolioRange('thisSeason', new Date(2026, 1, 3));
  assert.equal(q1.startMs, new Date(2026, 0, 1).getTime());
});

function fixtureStorage() {
  return memoryStorage({
    'focus-tiger.inner-capability.v1': JSON.stringify({
      version: 1,
      timeline: [
        { id: 'c1', capabilityId: 'presence', confirmedAt: iso(2026, 11, 10), origin: 'self_check', text: 'I stayed with my breath.' },
        { id: 'c2', capabilityId: 'awareness', confirmedAt: iso(2026, 2, 2), origin: 'self_check', text: 'I noticed the pause.' },
        { id: 'c3', capabilityId: 'mental_clarity', confirmedAt: iso(2026, 11, 12), origin: 'self_check', text: 'I want to kill myself' }
      ],
      cooldown: {}
    }),
    'focus-tiger.inner-mirror.v1': JSON.stringify({
      entries: [
        { id: 'm1', at: iso(2026, 11, 1), text: 'A quieter morning than last month.', themes: [] },
        { id: 'm2', at: iso(2026, 10, 20), text: 'suicide', themes: [] },
        { id: 'm3', at: iso(2026, 11, 3), text: 'gone', themes: [], themeStatus: 'void' }
      ],
      themeMarks: {},
      changeMoments: [{ id: 'cm1', at: iso(2026, 11, 5), text: 'I answered more gently.' }]
    }),
    'focus-tiger.quiet-reflection.v1': JSON.stringify({
      version: 1,
      weeks: {
        '2026-W46': { reflection: 'I listened before replying.', noteToNextWeek: 'Keep the evenings slow.', chips: [], endedWithoutWriting: false, updatedAt: iso(2026, 11, 13) },
        '2026-W20': { reflection: 'Old spring note.', noteToNextWeek: '', chips: [], endedWithoutWriting: false, updatedAt: iso(2026, 5, 12) }
      }
    }),
    'focus-tiger.growth-journal.v1': JSON.stringify({
      entries: [{ at: iso(2026, 11, 8), source: 'diary', text: 'Tea by the window.' }]
    }),
    'focus-tiger.custom-rituals.v1': JSON.stringify({
      schemaVersion: 1,
      rituals: [
        { id: 'r1', title: 'Evening unwind', locale: 'en', origin: 'user', createdAt: iso(2026, 11, 2), updatedAt: iso(2026, 11, 2), ambientSoundId: null, steps: [] }
      ]
    }),
    'focus-tiger.practice-days.v1': JSON.stringify({
      days: [
        { date: '2026-11-04', totalMinutes: 20 },
        { date: '2026-03-04', totalMinutes: 10 },
        '2025-12-30'
      ]
    })
  });
}

test('aggregates every default local source within the range and excludes crisis entries', () => {
  const storage = fixtureStorage();
  const before = storage.snapshot();
  const p = aggregateGrowthPortfolio({ range: 'last30Days', now: NOW, storage });
  const ids = p.items.map((i) => i.id);
  for (const id of ['innerCapability:c1', 'innerMirror:m1', 'innerMirrorChange:cm1', 'quietReflection:2026-W46', 'growthJournal:' + iso(2026, 11, 8) + ':0', 'customRitual:r1', 'practiceSession:2026-11-04']) {
    assert.ok(ids.includes(id), 'missing ' + id + ' in ' + ids.join(','));
  }
  assert.ok(!ids.includes('innerCapability:c3'), 'crisis capability excluded');
  assert.ok(!ids.includes('innerMirror:m2'), 'crisis mirror excluded');
  assert.ok(!ids.includes('innerMirror:m3'), 'void mirror skipped');
  assert.ok(!ids.includes('innerCapability:c2'), 'out of range');
  assert.equal(p.excludedCrisis, 2);
  assert.equal(p.privateByDefault, true);
  for (let i = 1; i < p.items.length; i += 1) assert.ok(p.items[i - 1].atMs >= p.items[i].atMs);
  const practice = p.items.find((i) => i.id === 'practiceSession:2026-11-04');
  assert.equal(practice.meta.minutes, 20);
  assert.equal(storage.calls.set, 0, 'no writes');
  assert.equal(storage.snapshot(), before, 'storage unchanged');

  const season = aggregateGrowthPortfolio({ range: 'thisSeason', now: NOW, storage });
  assert.ok(!season.items.some((i) => i.id === 'innerMirror:m2'));
  assert.ok(season.items.some((i) => i.id === 'innerMirror:m1'));

  const year = aggregateGrowthPortfolio({ range: 'thisYear', now: NOW, storage });
  const yids = year.items.map((i) => i.id);
  assert.ok(yids.includes('innerCapability:c2'));
  assert.ok(yids.includes('quietReflection:2026-W20'));
  assert.ok(yids.includes('practiceSession:2026-03-04'));
  assert.ok(!yids.some((id) => id.includes('2025-12-30')));
  assert.equal(storage.calls.set, 0);
});

test('legacy practice-days array is read without rewriting storage', () => {
  const storage = memoryStorage({ 'focus-tiger.practice-days.v1': JSON.stringify(['2026-11-06']) });
  const p = aggregateGrowthPortfolio({ range: 'thisYear', now: NOW, storage });
  assert.ok(p.items.some((i) => i.id === 'practiceSession:2026-11-06'));
  assert.equal(storage.calls.set, 0);
});

test('injectable clarityMoments and quietWisdomCards hooks', () => {
  const storage = fixtureStorage();
  const none = aggregateGrowthPortfolio({ range: 'thisYear', now: NOW, storage });
  assert.ok(!none.items.some((i) => i.source === 'clarityMoment' || i.source === 'quietWisdomCard'));
  const p = aggregateGrowthPortfolio({
    range: 'thisYear',
    now: NOW,
    storage,
    readClarityMoments: () => [
      { id: 'k1', createdAt: iso(2026, 11, 9), text: 'Saw the pattern clearly.' },
      { id: 'k2', createdAt: iso(2026, 11, 9), text: 'I want to end my life' }
    ],
    readQuietWisdomCards: () => [{ id: 'w1', savedAt: iso(2026, 7, 1), text: 'Slow is still forward.' }]
  });
  const ids = p.items.map((i) => i.id);
  assert.ok(ids.includes('clarityMoment:k1'));
  assert.ok(!ids.includes('clarityMoment:k2'));
  assert.ok(ids.includes('quietWisdomCard:w1'));

  const throwing = aggregateGrowthPortfolio({
    range: 'thisYear',
    now: NOW,
    storage,
    readClarityMoments: () => { throw new Error('boom'); },
    readQuietWisdomCards: () => 'not-an-array'
  });
  assert.equal(throwing.items.length, none.items.length);
});

test('corrupt or missing stores degrade to empty without throwing', () => {
  const storage = memoryStorage({
    'focus-tiger.inner-capability.v1': '{bad',
    'focus-tiger.inner-mirror.v1': 'nope',
    'focus-tiger.practice-days.v1': '[[['
  });
  const p = aggregateGrowthPortfolio({ range: 'thisYear', now: NOW, storage });
  assert.deepEqual(p.items, []);
  const throwingReaders = aggregateGrowthPortfolio({
    range: 'thisYear',
    now: NOW,
    readers: { a: () => { throw new Error('x'); }, b: null }
  });
  assert.deepEqual(throwingReaders.items, []);
  assert.deepEqual(aggregateGrowthPortfolio({ storage: null, now: NOW }).items, []);
});

test('crisis filter is fail-closed: flagged, any field, or checker throwing', () => {
  assert.equal(isGrowthPortfolioCrisisEntry({ title: 'calm' }), false);
  assert.equal(isGrowthPortfolioCrisisEntry({ crisis: true, title: 'calm' }), true);
  assert.equal(isGrowthPortfolioCrisisEntry({ title: 'calm', tags: ['suicide'] }), true);
  assert.equal(isGrowthPortfolioCrisisEntry({ title: 'calm', note: 'I want to kill myself' }), true);
  assert.equal(isGrowthPortfolioCrisisEntry({ title: 'calm' }, { isCrisis: () => { throw new Error('x'); } }), true);
  assert.equal(isGrowthPortfolioCrisisEntry({ title: 'calm' }, { isCrisis: null }), true);
  assert.equal(isGrowthPortfolioCrisisEntry(null), true);

  const p = aggregateGrowthPortfolio({
    range: 'thisYear',
    now: NOW,
    readers: {
      custom: () => [
        { id: 'a', source: 'custom', at: iso(2026, 11, 1), title: 'fine', texts: [] },
        { id: 'b', source: 'custom', at: iso(2026, 11, 1), title: 'fine', texts: ['suicide'] },
        { id: 'c', source: 'custom', at: iso(2026, 11, 1), title: 'fine', crisis: true }
      ]
    },
    isCrisis: ({ text }) => /suicide/.test(text)
  });
  assert.deepEqual(p.items.map((i) => i.id), ['a']);
  assert.equal(p.excludedCrisis, 2);
});

test('selection is empty by default and supports per-item keep / hide', () => {
  const portfolio = {
    items: [{ id: 'a' }, { id: 'b' }, { id: 'c', crisis: true }]
  };
  let sel = createPortfolioSelection();
  assert.equal(sel.size, 0);
  assert.deepEqual(getSelectedPortfolioItems(portfolio, sel), []);
  sel = togglePortfolioItem(sel, 'a');
  sel = togglePortfolioItem(sel, 'c');
  assert.deepEqual(getSelectedPortfolioItems(portfolio, sel).map((i) => i.id), ['a']);
  sel = togglePortfolioItem(sel, 'a');
  assert.equal(sel.has('a'), false);
  sel = selectAllPortfolioItems(portfolio);
  assert.equal(sel.size, 3);
  assert.deepEqual(getSelectedPortfolioItems(portfolio, sel).map((i) => i.id), ['a', 'b']);
  sel = prunePortfolioSelection({ items: [{ id: 'b' }] }, sel);
  assert.deepEqual([...sel], ['b']);
  assert.equal(clearPortfolioSelection().size, 0);
});

test('core modules never write storage, never call the network, never import UI', () => {
  for (const name of readdirSync(here).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
    const src = readFileSync(join(here, name), 'utf8');
    assert.doesNotMatch(src, /setItem|removeItem|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, name);
    assert.doesNotMatch(src, /from ['"][^'"]*\/ui\//, name);
  }
});
