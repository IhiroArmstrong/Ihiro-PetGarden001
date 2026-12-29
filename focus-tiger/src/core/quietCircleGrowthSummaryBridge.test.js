/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUIET_CIRCLE_SHARED_SUMMARY_EVENT,
  QUIET_CIRCLE_GROWTH_SUMMARY_FIELDS,
  buildQuietCircleGrowthSummaries,
  createQuietCircleGrowthSummaryBridge
} from './quietCircleGrowthSummaryBridge.js';

// Exact detail shape emitted by T154-K2b (2458bbf0).
function detail(overrides = {}) {
  return {
    participantCount: 3,
    sharedQuietCount: 3,
    durationMinutes: 10,
    reflectionLine: '',
    completedAt: '2026-12-29T09:00:00.000Z',
    ...overrides
  };
}

function emit(target, value, type = 'focus-tiger:quiet-circle-shared-summary') {
  target.dispatchEvent(new CustomEvent(type, { detail: value }));
}

test('listens to the Quiet Circle window event and collects summaries in order', () => {
  const target = new EventTarget();
  const changes = [];
  const bridge = createQuietCircleGrowthSummaryBridge({
    target,
    onChange: (rows) => changes.push(rows)
  });
  assert.equal(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, 'focus-tiger:quiet-circle-shared-summary');
  assert.deepEqual(bridge.read(), []);

  emit(target, detail());
  emit(target, detail({ durationMinutes: 5, reflectionLine: 'A calm pause in the afternoon.' }));
  emit(target, detail(), 'focus-tiger:unrelated');

  assert.deepEqual(bridge.read(), [
    detail(),
    detail({ durationMinutes: 5, reflectionLine: 'A calm pause in the afternoon.' })
  ]);
  assert.equal(changes.length, 2);
  assert.deepEqual(changes[1], bridge.read());
  bridge.destroy();
});

test('drops gamification, personal comparisons, confide text and companion data', () => {
  const input = detail({
    rank: 1,
    ranking: [1, 2],
    leaderboard: ['A'],
    streak: 12,
    points: 100,
    score: 8,
    personalDurationMinutes: 7,
    durationComparison: '+4',
    confideText: 'private confide content',
    journalText: 'private journal content',
    companions: [{ nickname: 'A', privateNote: 'companion secret' }],
    participants: [{ memberId: 'member-1', email: 'a@example.com' }]
  });
  const before = structuredClone(input);
  const output = buildQuietCircleGrowthSummaries(input);
  assert.deepEqual(output, [detail()]);
  assert.deepEqual(Object.keys(output[0]), [...QUIET_CIRCLE_GROWTH_SUMMARY_FIELDS]);
  assert.deepEqual(input, before);
  assert.ok(Object.isFrozen(output));
  assert.ok(Object.isFrozen(output[0]));
});

test('keeps the user optional personal reflection only when it is safe', () => {
  const line = '今日は静かに過ごせた。';
  assert.equal(buildQuietCircleGrowthSummaries(detail({ reflectionLine: line }))[0].reflectionLine, line);

  for (const reflectionLine of ['I want to kill myself', '我想自杀', '死にたい']) {
    assert.deepEqual(
      buildQuietCircleGrowthSummaries(detail({ reflectionLine })),
      [detail({ reflectionLine: '' })]
    );
  }
  assert.equal(
    buildQuietCircleGrowthSummaries(detail({
      reflectionLine: 'A private confide content here',
      confideText: 'private confide content'
    }))[0].reflectionLine,
    ''
  );
  assert.equal(
    buildQuietCircleGrowthSummaries(detail({ reflectionLine: line }), {
      checkCrisis() { throw new Error('unavailable'); }
    })[0].reflectionLine,
    ''
  );
});

test('missing or corrupt data returns an empty list without inventing content', () => {
  const invalid = [
    undefined, null, '', '{broken', 0, false, [], {},
    detail({ participantCount: undefined }),
    detail({ sharedQuietCount: undefined }),
    detail({ durationMinutes: undefined }),
    detail({ participantCount: -1 }),
    detail({ participantCount: 1.5 }),
    detail({ sharedQuietCount: '3' }),
    detail({ durationMinutes: NaN }),
    detail({ durationMinutes: Infinity }),
    detail({ participantCount: { value: 3 } }),
    detail({ participantCount: 0, sharedQuietCount: 0, durationMinutes: 0 }),
    detail({ completedAt: undefined }),
    detail({ completedAt: '' }),
    detail({ completedAt: 'not a date' }),
    detail({ completedAt: '2026-02-30T09:00:00.000Z' }),
    detail({ completedAt: '2026-02-29T09:00:00.000Z' }),
    detail({ completedAt: '2026-12-29T09:00:00.000Z private text' }),
    detail({ reflectionLine: { text: 'nested private data' } }),
    detail({ type: 'confide' }),
    detail({ type: 'journal' }),
    detail({ crisis: true }),
    Object.create(detail()),
    new Proxy({}, { getPrototypeOf() { throw new Error('broken'); } })
  ];
  for (const value of invalid) {
    assert.deepEqual(buildQuietCircleGrowthSummaries(value), []);
  }

  const accessor = detail();
  Object.defineProperty(accessor, 'participantCount', { get() { throw new Error('broken'); } });
  assert.deepEqual(buildQuietCircleGrowthSummaries(accessor), []);

  // The sender can emit completedAt: null; preserve that absence.
  assert.deepEqual(
    buildQuietCircleGrowthSummaries(detail({ completedAt: null })),
    [detail({ completedAt: null })]
  );
  assert.equal(
    buildQuietCircleGrowthSummaries(detail({ completedAt: '2028-02-29T09:00:00.000Z' })).length,
    1
  );
});

test('accepts injected in-memory summaries and skips repeated replay of the same event', () => {
  const target = new EventTarget();
  const bridge = createQuietCircleGrowthSummaryBridge({ target });
  const first = Object.freeze(detail());
  const second = Object.freeze(detail({ durationMinutes: 20 }));
  emit(target, first);
  const accepted = bridge.receiveMany([first, null, { broken: true }, second]);
  assert.equal(accepted.length, 2);
  assert.deepEqual(bridge.read(), [first, second]);
  assert.deepEqual(bridge.receiveMany(null), []);

  emit(target, null);
  emit(target, detail({ durationMinutes: -5 }));
  assert.deepEqual(bridge.read(), [first, second]);
  bridge.destroy();
});

test('starts once, stops, clears memory and destroys without affecting new listeners', () => {
  const target = new EventTarget();
  const bridge = createQuietCircleGrowthSummaryBridge({ target, autoStart: false });
  emit(target, detail());
  assert.deepEqual(bridge.read(), []);

  assert.equal(bridge.start(), true);
  assert.equal(bridge.start(), true);
  const first = detail();
  emit(target, first);
  assert.equal(bridge.read().length, 1);

  bridge.stop();
  emit(target, detail());
  assert.equal(bridge.read().length, 1);

  bridge.clear();
  assert.deepEqual(bridge.read(), []);
  assert.deepEqual(bridge.receive(first), [first]);

  bridge.start();
  bridge.destroy();
  bridge.destroy();
  emit(target, detail());
  assert.deepEqual(bridge.receive(detail()), []);
  assert.equal(bridge.start(), false);
  assert.deepEqual(bridge.read(), []);
});

test('works without a window and contains consumer errors', () => {
  const bridge = createQuietCircleGrowthSummaryBridge({
    target: null,
    onChange() { throw new Error('consumer failed'); }
  });
  assert.equal(bridge.start(), false);
  assert.deepEqual(bridge.receive(detail()), [detail()]);
  assert.equal(bridge.read().length, 1);
  bridge.destroy();
});

test('uses the default window when no target is injected', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const target = new EventTarget();
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: target });
  let bridge;
  try {
    bridge = createQuietCircleGrowthSummaryBridge();
    emit(target, detail());
    assert.deepEqual(bridge.read(), [detail()]);
  } finally {
    bridge?.destroy();
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else delete globalThis.window;
  }
});

test('copies input values and remains independent of storage', () => {
  const descriptors = {};
  let storageAccesses = 0;
  for (const key of ['localStorage', 'sessionStorage', 'indexedDB']) {
    descriptors[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {
      configurable: true,
      get() { storageAccesses += 1; throw new Error('storage forbidden'); }
    });
  }
  try {
    const input = detail({ reflectionLine: 'A quiet afternoon.' });
    const bridge = createQuietCircleGrowthSummaryBridge({ target: new EventTarget() });
    bridge.receive(input);
    input.participantCount = 99;
    input.reflectionLine = 'changed';
    assert.deepEqual(bridge.read(), [detail({ reflectionLine: 'A quiet afternoon.' })]);
    bridge.clear();
    bridge.destroy();
    assert.equal(storageAccesses, 0);
  } finally {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }

  const source = readFileSync(new URL('./quietCircleGrowthSummaryBridge.js', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/^import[\s\S]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['./innerMirror/innerMirrorCrisis.js']);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|homeV2LeftQuietCircleMount|GrowthJourneyDetailUI/);
});
