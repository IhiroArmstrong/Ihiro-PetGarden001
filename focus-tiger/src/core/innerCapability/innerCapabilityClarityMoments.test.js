/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INNER_CAPABILITY_SOURCES,
  INNER_CAPABILITY_SOURCE_KEYS,
  collectInnerCapabilityLines
} from './index.js';
import { CLARITY_MOMENTS_STORAGE_KEY, saveClarityMoment } from '../clarityMoments/clarityMomentsStore.js';
import { GROWTH_JOURNAL_STORAGE_KEY } from '../growthJournal/growthJournalStore.js';
import { QUIET_REFLECTION_STORAGE_KEY } from '../quietReflection/quietReflectionStore.js';
import { INNER_MIRROR_STORAGE_KEY } from '../innerMirror/innerMirrorStore.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

const AT = '2026-12-12T08:00:00.000Z';
const CRISIS_EN = 'I want to kill myself';

function existingSeed() {
  return {
    [GROWTH_JOURNAL_STORAGE_KEY]: JSON.stringify({
      entries: [
        { at: '2026-12-10T08:00:00.000Z', source: 'diary', text: 'Daily noticing line.' },
        { at: '2026-12-11T08:00:00.000Z', source: 'thought-drop', text: 'Thought drop line.' }
      ]
    }),
    [QUIET_REFLECTION_STORAGE_KEY]: JSON.stringify({
      version: 1,
      weeks: {
        '2026-W50': { reflection: 'Quiet reflection line.', updatedAt: '2026-12-13T08:00:00.000Z' }
      }
    }),
    [INNER_MIRROR_STORAGE_KEY]: JSON.stringify({
      entries: [{ id: 'im-1', at: '2026-12-14T08:00:00.000Z', text: 'Inner mirror line.', themes: [], themeStatus: 'active' }],
      themeMarks: {},
      changeMoments: []
    })
  };
}

function moment(id, beforeText, afterText, extra = {}) {
  return { id, practiceType: 'sit', createdAt: AT, beforeText, afterText, ...extra };
}

function memoryStorage(clarity, extra = existingSeed()) {
  const seed = { ...extra };
  if (clarity !== undefined) {
    seed[CLARITY_MOMENTS_STORAGE_KEY] =
      typeof clarity === 'string' ? clarity : JSON.stringify({ version: 1, moments: clarity });
  }
  const map = new Map(Object.entries(seed));
  const writes = [];
  return {
    map,
    writes,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      writes.push(['set', key]);
      map.set(key, String(value));
    },
    removeItem: (key) => {
      writes.push(['remove', key]);
      map.delete(key);
    },
    clear: () => {
      writes.push(['clear']);
      map.clear();
    }
  };
}

function failOnlyClarity(storage) {
  return {
    ...storage,
    getItem(key) {
      if (key === CLARITY_MOMENTS_STORAGE_KEY) throw new Error('blocked');
      return storage.getItem(key);
    }
  };
}

const clarityOf = (result) => result.lines.filter((line) => line.source === 'clarity_moments');

function assertExistingSources(result) {
  const existing = result.lines.filter((line) => line.source !== 'clarity_moments');
  assert.deepEqual(
    existing.map((line) => [line.source, line.text]),
    [
      ['daily_noticing', 'Daily noticing line.'],
      ['thought_drop', 'Thought drop line.'],
      ['quiet_reflection', 'Quiet reflection line.'],
      ['inner_mirror', 'Inner mirror line.']
    ]
  );
}

test('Clarity Moments is the fifth source, after the four existing sources', () => {
  assert.deepEqual(
    [...INNER_CAPABILITY_SOURCES],
    ['daily_noticing', 'thought_drop', 'quiet_reflection', 'inner_mirror', 'clarity_moments']
  );
  assert.deepEqual(
    [...INNER_CAPABILITY_SOURCE_KEYS],
    [GROWTH_JOURNAL_STORAGE_KEY, QUIET_REFLECTION_STORAGE_KEY, INNER_MIRROR_STORAGE_KEY, CLARITY_MOMENTS_STORAGE_KEY]
  );
});

test('default reader returns the user own before and after lines and writes nothing', () => {
  const writer = memoryStorage(undefined);
  assert.equal(
    saveClarityMoment(moment('saved', '  My mind   was busy. ', 'I noticed a little more space.'), { storage: writer }).ok,
    true
  );
  const storage = memoryStorage(writer.map.get(CLARITY_MOMENTS_STORAGE_KEY));
  const snapshot = [...storage.map.entries()];
  const result = collectInnerCapabilityLines(storage);

  assert.deepEqual(clarityOf(result), [
    {
      source: 'clarity_moments',
      at: AT,
      text: 'My mind was busy.',
      ref: 'clarity-moment:saved:1-before',
      atMs: Date.parse(AT)
    },
    {
      source: 'clarity_moments',
      at: AT,
      text: 'I noticed a little more space.',
      ref: 'clarity-moment:saved:2-after',
      atMs: Date.parse(AT)
    }
  ]);
  assertExistingSources(result);
  assert.deepEqual(
    result.lines.map((line) => line.text),
    [
      'Daily noticing line.',
      'Thought drop line.',
      'My mind was busy.',
      'I noticed a little more space.',
      'Quiet reflection line.',
      'Inner mirror line.'
    ]
  );
  assert.deepEqual(storage.writes, []);
  assert.deepEqual([...storage.map.entries()], snapshot);
});

test('legacy arrays and one-sided moments keep only the lines the user wrote', () => {
  const storage = memoryStorage(
    JSON.stringify([
      moment('before', 'Only before.', ''),
      moment('after', '', 'Only after.'),
      null,
      42,
      { id: 'bad', practiceType: 'sit', createdAt: 'not a date', beforeText: 'Ignored.' }
    ])
  );
  const result = collectInnerCapabilityLines(storage);
  assert.deepEqual(
    clarityOf(result).map((line) => line.text).sort(),
    ['Only after.', 'Only before.']
  );
  assertExistingSources(result);
});

test('default localStorage is read when no storage is passed; explicit null skips Clarity Moments', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = memoryStorage([moment('global', 'Global before.', 'Global after.')]);
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    assert.equal(clarityOf(collectInnerCapabilityLines()).length, 2);
    assert.deepEqual(clarityOf(collectInnerCapabilityLines(null)), []);
    assert.deepEqual(storage.writes, []);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('missing, corrupt or throwing Clarity Moments leave the other four sources intact', () => {
  const absent = [
    undefined,
    '',
    '{nope',
    '{"a":1}',
    '"text"',
    'null',
    JSON.stringify({ version: 1, moments: [null, 7, { id: 'x' }] })
  ];
  for (const value of absent) {
    const storage = memoryStorage(value);
    const snapshot = [...storage.map.entries()];
    const result = collectInnerCapabilityLines(storage);
    assert.deepEqual(clarityOf(result), []);
    assertExistingSources(result);
    assert.deepEqual(storage.writes, []);
    assert.deepEqual([...storage.map.entries()], snapshot);
  }

  const throwing = failOnlyClarity(memoryStorage([moment('a', 'Before.', 'After.')]));
  const result = collectInnerCapabilityLines(throwing);
  assert.deepEqual(clarityOf(result), []);
  assertExistingSources(result);

  const hostile = moment('hostile', 'Before.', 'After.');
  Object.defineProperty(hostile, 'beforeText', {
    get() {
      throw new Error('broken row');
    }
  });
  for (const clarityMoments of [
    () => {
      throw new Error('reader failed');
    },
    () => null,
    () => ({ moments: [] }),
    () => [moment('ok', 'Partial before.', 'Partial after.'), hostile]
  ]) {
    const injected = collectInnerCapabilityLines(memoryStorage(undefined), { readers: { clarityMoments } });
    assert.deepEqual(clarityOf(injected), []);
    assertExistingSources(injected);
  }
});

test('injected Clarity reader receives only a read-only storage view', () => {
  const storage = memoryStorage(undefined);
  const result = collectInnerCapabilityLines(storage, {
    locale: 'ja',
    readers: {
      clarityMoments: ({ storage: view, locale }) => {
        assert.deepEqual(Object.keys(view), ['getItem']);
        assert.equal(locale, 'ja');
        return [moment('injected', 'Injected before.', 'Injected after.')];
      }
    }
  });
  assert.deepEqual(clarityOf(result).map((line) => line.text), ['Injected before.', 'Injected after.']);
  assert.deepEqual(storage.writes, []);
});

test('a crisis in either stored before or after excludes the whole Clarity Moment', () => {
  const unsafe = [
    moment('c1', CRISIS_EN, 'Safe partner one.'),
    moment('c2', 'Safe partner two.', CRISIS_EN),
    moment('c3', 'Safe partner three.', '死にたい'),
    moment('c4', '我想死，也注意到了。', 'Safe partner four.'),
    moment('c5', 'Safe partner five.', 'Safe partner six.', { isCrisis: true }),
    moment('c6', 'Long line. '.repeat(40) + CRISIS_EN, 'Safe partner seven.')
  ];
  for (const locale of ['en', 'ja', 'zh']) {
    const storage = memoryStorage([
      ...unsafe,
      moment('safe', 'I felt restless.', 'I felt a little calmer.')
    ]);
    const snapshot = [...storage.map.entries()];
    const result = collectInnerCapabilityLines(storage, { locale });
    assert.deepEqual(clarityOf(result).map((line) => line.text), [
      'I felt restless.',
      'I felt a little calmer.'
    ]);
    assert.equal(result.excludedCrisisCount, unsafe.length);
    assertExistingSources(result);
    assert.deepEqual([...storage.map.entries()], snapshot);
  }
});

test('crisis entries returned by an injected reader are also excluded', () => {
  const result = collectInnerCapabilityLines(memoryStorage(undefined), {
    readers: {
      clarityMoments: () => [
        moment('c1', CRISIS_EN, 'Safe partner one.'),
        moment('c2', 'Safe partner two.', CRISIS_EN),
        moment('c3', 'Flagged before.', 'Flagged after.', { crisis: true }),
        moment('safe', 'Safe before.', '')
      ]
    }
  });
  assert.deepEqual(clarityOf(result).map((line) => line.text), ['Safe before.']);
  assert.equal(result.excludedCrisisCount, 3);
  assertExistingSources(result);
});

test('when the shared crisis check throws, the whole Clarity Moment is excluded', () => {
  const rows = [
    moment('e1', 'Before error marker.', 'Partner of first error.'),
    moment('e2', 'Partner of second error.', 'After error marker.'),
    moment('safe', 'Safe before.', 'Safe after.')
  ];
  const original = String.prototype.normalize;
  let thrown = 0;
  String.prototype.normalize = function (...args) {
    if (String(this).includes('error marker')) {
      thrown += 1;
      throw new Error('safety check failed');
    }
    return original.apply(this, args);
  };
  try {
    assert.throws(() => isInnerMirrorCrisis({ text: 'Before error marker.' }));
    const storage = memoryStorage(rows);
    const direct = collectInnerCapabilityLines(storage);
    const injected = collectInnerCapabilityLines(memoryStorage(undefined), {
      readers: { clarityMoments: () => rows }
    });
    for (const result of [direct, injected]) {
      assert.deepEqual(clarityOf(result).map((line) => line.text), ['Safe before.', 'Safe after.']);
      assert.equal(result.excludedCrisisCount, 2);
      assertExistingSources(result);
    }
    assert.deepEqual(storage.writes, []);
    assert.ok(thrown > 1);
  } finally {
    String.prototype.normalize = original;
  }
});
