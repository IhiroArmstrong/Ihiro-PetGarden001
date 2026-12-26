/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_FILE_ERROR as E,
  CUSTOM_RITUAL_FILE_EXTENSION,
  CUSTOM_RITUAL_FILE_KIND,
  CUSTOM_RITUAL_FILE_SCHEMA_VERSION,
  CUSTOM_RITUAL_SORT_MODES,
  MAX_SINGLE_RITUAL_FILE_BYTES,
  customRitualFileSlug,
  customRitualTotalDurationSec,
  parseSingleCustomRitualFile,
  serializeSingleCustomRitualFile,
  sortCustomRituals
} from './customRitualFileIoAndSort.js';
import { buildCustomRitualFromInput } from './customRitualSchema.js';

function sampleRitual(overrides = {}) {
  return {
    id: 'crt_local123',
    title: 'Morning Calm',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    lastUsedAt: '2026-12-03T00:00:00.000Z',
    ambientSoundId: 'rain',
    steps: [
      { kind: 'bell', role: 'open' },
      { kind: 'breath', inhaleSec: 4, holdSec: 2, exhaleSec: 6, waitSec: 0, rounds: 3 },
      { kind: 'silence', durationSec: 300, intervalBellSec: 60 },
      { kind: 'prompt', text: 'Notice the breath.' },
      { kind: 'bell', role: 'close' }
    ],
    ...overrides
  };
}

function envelope(ritual, extra = {}) {
  return JSON.stringify({
    kind: CUSTOM_RITUAL_FILE_KIND,
    schemaVersion: CUSTOM_RITUAL_FILE_SCHEMA_VERSION,
    ritual,
    ...extra
  });
}

function portable(overrides = {}) {
  const r = sampleRitual(overrides);
  return {
    schemaVersion: 1,
    title: r.title,
    locale: r.locale,
    ambientSoundId: r.ambientSoundId,
    steps: r.steps
  };
}

// ---------------------------------------------------------------- export

test('export: stored ritual serializes to versioned portable file', () => {
  const out = serializeSingleCustomRitualFile(sampleRitual());
  assert.equal(out.ok, true);
  assert.equal(out.filename, 'Morning-Calm.samatia-practice.json');
  assert.equal(out.payload.kind, 'samatia-custom-practice-file');
  assert.equal(out.payload.schemaVersion, 1);
  assert.deepEqual(Object.keys(out.payload.ritual).sort(), [
    'ambientSoundId',
    'locale',
    'schemaVersion',
    'steps',
    'title'
  ]);
  assert.equal(out.byteLength, new TextEncoder().encode(out.json).byteLength);
  assert.ok(out.json.endsWith('\n'));
});

test('export: strips private ids, timestamps, origin and share secrets', () => {
  const out = serializeSingleCustomRitualFile(
    sampleRitual({
      editToken: 'secret-edit',
      editTokenHash: 'hash',
      shareToken: 'tok',
      shareId: 'AbCdEf123456',
      shareUrl: 'https://example.test/?practiceShare=AbCdEf123456',
      _internal: { x: 1 }
    })
  );
  assert.equal(out.ok, true);
  for (const needle of [
    'crt_local123',
    'secret-edit',
    'hash',
    'tok',
    'AbCdEf123456',
    'shareUrl',
    '_internal',
    'createdAt',
    'updatedAt',
    'lastUsedAt',
    'origin'
  ]) {
    assert.equal(out.json.includes(needle), false, needle);
  }
});

test('export: device-local user ambient becomes null; official kept', () => {
  const user = serializeSingleCustomRitualFile(sampleRitual({ ambientSoundId: 'user-abc' }));
  assert.equal(user.ok, true);
  assert.equal(user.payload.ritual.ambientSoundId, null);
  const official = serializeSingleCustomRitualFile(sampleRitual({ ambientSoundId: 'rain' }));
  assert.equal(official.payload.ritual.ambientSoundId, 'rain');
});

test('export -> import round trip', () => {
  const out = serializeSingleCustomRitualFile(sampleRitual());
  const back = parseSingleCustomRitualFile(out.json);
  assert.equal(back.ok, true);
  assert.deepEqual(back.ritual, out.payload.ritual);
  // Imported portable ritual is accepted by the store's write validator.
  const built = buildCustomRitualFromInput({ ...back.ritual, origin: 'user' });
  assert.equal(built.ok, true);
  assert.equal(built.ritual.title, 'Morning Calm');
  assert.equal(built.ritual.steps.length, 5);
});

test('export: invalid inputs return controlled error codes', () => {
  assert.deepEqual(serializeSingleCustomRitualFile(null), { ok: false, errorCode: E.STRUCTURE });
  assert.deepEqual(serializeSingleCustomRitualFile([]), { ok: false, errorCode: E.STRUCTURE });
  assert.equal(serializeSingleCustomRitualFile(sampleRitual({ steps: [] })).errorCode, E.EMPTY_STEPS);
  assert.equal(serializeSingleCustomRitualFile(sampleRitual({ title: '   ' })).errorCode, E.TITLE);
  assert.equal(
    serializeSingleCustomRitualFile(
      sampleRitual({ steps: [{ kind: 'silence', durationSec: Number.NaN }] })
    ).errorCode,
    E.INVALID_DURATION
  );
  assert.equal(
    serializeSingleCustomRitualFile(
      sampleRitual({ steps: [{ kind: 'silence', durationSec: -5 }] })
    ).errorCode,
    E.INVALID_DURATION
  );
  assert.equal(
    serializeSingleCustomRitualFile(sampleRitual({ steps: [{ kind: 'ambient' }] })).errorCode,
    E.INVALID_STEP_KIND
  );
  const many = Array.from({ length: 13 }, () => ({ kind: 'bell', role: 'open' }));
  assert.equal(serializeSingleCustomRitualFile(sampleRitual({ steps: many })).errorCode, E.TOO_MANY_STEPS);
});

test('export: throwing getter never escapes', () => {
  const evil = {
    get title() {
      throw new Error('boom-internal');
    },
    steps: []
  };
  const out = serializeSingleCustomRitualFile(evil);
  assert.equal(out.ok, false);
  assert.equal(JSON.stringify(out).includes('boom-internal'), false);
});

// ---------------------------------------------------------------- filename

test('filename: CJK / Japanese titles preserved', () => {
  assert.equal(customRitualFileSlug('朝の静けさ'), '朝の静けさ');
  assert.equal(customRitualFileSlug('晚间 放松'), '晚间-放松');
  const out = serializeSingleCustomRitualFile(sampleRitual({ title: '夜の呼吸' }));
  assert.equal(out.filename, `夜の呼吸${CUSTOM_RITUAL_FILE_EXTENSION}`);
});

test('filename: path traversal and reserved / control chars removed', () => {
  const slug = customRitualFileSlug('../../etc/passwd');
  assert.equal(slug.includes('/'), false);
  assert.equal(slug.includes('..'), false);
  assert.equal(slug, 'etc-passwd');
  const win = customRitualFileSlug('..\\..\\Windows\\system32');
  assert.equal(win.includes('\\'), false);
  assert.equal(serializeSingleCustomRitualFile(sampleRitual({ title: '../../x' })).filename.includes('/'), false);
  const reserved = customRitualFileSlug('a<b>c:d"e|f?g*h');
  assert.equal(/[<>:"|?*]/.test(reserved), false);
  const ctrl = customRitualFileSlug('ab\u0000\u001fcd\u202Eef');
  assert.equal(/[\u0000-\u001f\u202e]/i.test(ctrl), false);
});

test('filename: empty / symbol-only title falls back; long titles bounded; reserved device names', () => {
  assert.equal(customRitualFileSlug(''), 'custom-practice');
  assert.equal(customRitualFileSlug('///...'), 'custom-practice');
  assert.equal(customRitualFileSlug(null), 'custom-practice');
  assert.equal(customRitualFileSlug('CON'), 'practice-CON');
  const long = customRitualFileSlug('あ'.repeat(200));
  assert.ok(Array.from(long).length <= 60);
  // Title of only symbols is rejected? No: symbols survive plain-text cleaning, slug falls back.
  const out = serializeSingleCustomRitualFile(sampleRitual({ title: '***' }));
  assert.equal(out.ok, true);
  assert.equal(out.filename, 'custom-practice.samatia-practice.json');
});

// ---------------------------------------------------------------- import

test('import: non-string, empty, whitespace', () => {
  assert.equal(parseSingleCustomRitualFile(null).errorCode, E.NOT_STRING);
  assert.equal(parseSingleCustomRitualFile(undefined).errorCode, E.NOT_STRING);
  assert.equal(parseSingleCustomRitualFile(new Uint8Array([1])).errorCode, E.NOT_STRING);
  assert.equal(parseSingleCustomRitualFile({}).errorCode, E.NOT_STRING);
  assert.equal(parseSingleCustomRitualFile('').errorCode, E.EMPTY);
  assert.equal(parseSingleCustomRitualFile('  \n ').errorCode, E.EMPTY);
});

test('import: BOM tolerated', () => {
  const out = parseSingleCustomRitualFile('\uFEFF' + envelope(portable()));
  assert.equal(out.ok, true);
});

test('import: malformed / truncated JSON and non-object JSON', () => {
  assert.equal(parseSingleCustomRitualFile('{"kind":').errorCode, E.PARSE);
  assert.equal(parseSingleCustomRitualFile('not json').errorCode, E.PARSE);
  assert.equal(parseSingleCustomRitualFile('[]').errorCode, E.STRUCTURE);
  assert.equal(parseSingleCustomRitualFile('42').errorCode, E.STRUCTURE);
  assert.equal(parseSingleCustomRitualFile('"str"').errorCode, E.STRUCTURE);
  assert.equal(parseSingleCustomRitualFile('null').errorCode, E.STRUCTURE);
});

test('import: oversized file rejected before parse', () => {
  const big = '{"kind":' + ' '.repeat(MAX_SINGLE_RITUAL_FILE_BYTES) + 'oops';
  assert.equal(parseSingleCustomRitualFile(big).errorCode, E.TOO_LARGE);
  // multibyte counted as UTF-8 bytes
  const cjk = 'あ'.repeat(Math.ceil(MAX_SINGLE_RITUAL_FILE_BYTES / 3) + 1);
  assert.equal(parseSingleCustomRitualFile(cjk).errorCode, E.TOO_LARGE);
});

test('import: wrong kind, future schemaVersion, missing ritual', () => {
  assert.equal(
    parseSingleCustomRitualFile(JSON.stringify({ kind: 'custom-ritual-share', schemaVersion: 1, ritual: portable() })).errorCode,
    E.KIND
  );
  assert.equal(
    parseSingleCustomRitualFile(JSON.stringify({ kind: CUSTOM_RITUAL_FILE_KIND, schemaVersion: 2, ritual: portable() })).errorCode,
    E.SCHEMA_VERSION
  );
  assert.equal(
    parseSingleCustomRitualFile(JSON.stringify({ kind: CUSTOM_RITUAL_FILE_KIND, schemaVersion: '1', ritual: portable() })).errorCode,
    E.SCHEMA_VERSION
  );
  assert.equal(
    parseSingleCustomRitualFile(JSON.stringify({ kind: CUSTOM_RITUAL_FILE_KIND, schemaVersion: 1 })).errorCode,
    E.STRUCTURE
  );
  assert.equal(parseSingleCustomRitualFile(envelope(null)).errorCode, E.STRUCTURE);
  assert.equal(parseSingleCustomRitualFile(envelope([])).errorCode, E.STRUCTURE);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), schemaVersion: 9 })).errorCode, E.RITUAL_SCHEMA_VERSION);
});

test('import: title / locale rules', () => {
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), title: '' })).errorCode, E.TITLE);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), title: '<b></b>' })).errorCode, E.TITLE);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), title: 42 })).errorCode, E.TITLE);
  const long = parseSingleCustomRitualFile(envelope({ ...portable(), title: 'x'.repeat(100) }));
  assert.equal(long.ok, true);
  assert.equal(long.ritual.title.length, 40);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), locale: 'fr' })).errorCode, E.LOCALE);
  const noLocale = portable();
  delete noLocale.locale;
  const ok = parseSingleCustomRitualFile(envelope(noLocale));
  assert.equal(ok.ok, true);
  assert.equal(ok.ritual.locale, 'en');
  const ja = parseSingleCustomRitualFile(envelope({ ...portable(), locale: 'ja' }));
  assert.equal(ja.ritual.locale, 'ja');
});

test('import: step count and kind rules', () => {
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [] })).errorCode, E.EMPTY_STEPS);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: 'x' })).errorCode, E.STEPS);
  const missing = portable();
  delete missing.steps;
  assert.equal(parseSingleCustomRitualFile(envelope(missing)).errorCode, E.STEPS);
  const many = Array.from({ length: 13 }, () => ({ kind: 'bell', role: 'open' }));
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: many })).errorCode, E.TOO_MANY_STEPS);
  const twelve = Array.from({ length: 12 }, () => ({ kind: 'bell', role: 'open' }));
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: twelve })).ok, true);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [{ kind: 'ambient' }] })).errorCode, E.INVALID_STEP_KIND);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [{ kind: 'dance' }] })).errorCode, E.INVALID_STEP_KIND);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [null] })).errorCode, E.INVALID_STEP);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [{ kind: 'bell', role: 'middle' }] })).errorCode, E.INVALID_STEP);
  assert.equal(parseSingleCustomRitualFile(envelope({ ...portable(), steps: [{ kind: 'prompt', text: '  ' }] })).errorCode, E.INVALID_STEP);
});

test('import: invalid durations rejected explicitly (never defaulted)', () => {
  const cases = [
    { kind: 'silence', durationSec: -1 },
    { kind: 'silence', durationSec: 0 },
    { kind: 'silence', durationSec: 1.5 },
    { kind: 'silence', durationSec: '60' },
    { kind: 'silence', durationSec: null },
    { kind: 'silence' },
    { kind: 'silence', durationSec: 86401 },
    { kind: 'silence', durationSec: 1e308 },
    { kind: 'silence', durationSec: 60, intervalBellSec: -3 },
    { kind: 'breath', inhaleSec: 0, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 1 },
    { kind: 'breath', inhaleSec: 4, holdSec: -1, exhaleSec: 4, waitSec: 0, rounds: 1 },
    { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 0 },
    { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 1000 },
    { kind: 'breath', inhaleSec: 601, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 1 },
    { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0 }
  ];
  for (const step of cases) {
    const out = parseSingleCustomRitualFile(envelope({ ...portable(), steps: [step] }));
    assert.equal(out.ok, false, JSON.stringify(step));
    assert.equal(out.errorCode, E.INVALID_DURATION, JSON.stringify(step));
  }
  // JSON cannot carry NaN/Infinity literals, but 1e999 parses to Infinity.
  const inf = envelope({ ...portable(), steps: [{ kind: 'silence', durationSec: 1 }] }).replace(
    '"durationSec":1',
    '"durationSec":1e999'
  );
  assert.equal(parseSingleCustomRitualFile(inf).errorCode, E.INVALID_DURATION);
  // holdSec / waitSec = 0 and intervalBellSec = 0 are valid
  const zeroOk = parseSingleCustomRitualFile(
    envelope({
      ...portable(),
      steps: [
        { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 1 },
        { kind: 'silence', durationSec: 30, intervalBellSec: 0 }
      ]
    })
  );
  assert.equal(zeroOk.ok, true);
  assert.equal('intervalBellSec' in zeroOk.ritual.steps[1], false);
});

test('import: oversized prompt text clipped to 120', () => {
  const out = parseSingleCustomRitualFile(
    envelope({ ...portable(), steps: [{ kind: 'prompt', text: 'p'.repeat(500) }] })
  );
  assert.equal(out.ok, true);
  assert.equal(out.ritual.steps[0].text.length, 120);
});

test('import: private / unknown fields dropped, user ambient stripped', () => {
  const out = parseSingleCustomRitualFile(
    envelope(
      {
        ...portable({ ambientSoundId: 'user-local-1' }),
        id: 'crt_other',
        origin: 'starter',
        createdAt: '2020-01-01T00:00:00.000Z',
        editToken: 'secret',
        steps: [{ kind: 'silence', durationSec: 10, note: 'x', id: 'step-id' }]
      },
      { editToken: 'top-secret' }
    )
  );
  assert.equal(out.ok, true);
  assert.deepEqual(Object.keys(out.ritual).sort(), ['ambientSoundId', 'locale', 'schemaVersion', 'steps', 'title']);
  assert.equal(out.ritual.ambientSoundId, null);
  assert.deepEqual(out.ritual.steps[0], { kind: 'silence', durationSec: 10 });
  assert.equal(JSON.stringify(out).includes('secret'), false);
});

test('import: audio bytes rejected', () => {
  const out = parseSingleCustomRitualFile(
    envelope({ ...portable(), steps: [{ kind: 'silence', durationSec: 10, audioData: 'AAAA' }] })
  );
  assert.equal(out.errorCode, E.AUDIO_BYTES);
});

test('import: __proto__ / constructor / prototype never pollute Object.prototype', () => {
  const raw =
    '{"kind":"samatia-custom-practice-file","schemaVersion":1,"__proto__":{"polluted":true},' +
    '"constructor":{"prototype":{"polluted":true}},' +
    '"ritual":{"schemaVersion":1,"title":"Safe","locale":"en","ambientSoundId":null,' +
    '"__proto__":{"polluted":true},"prototype":{"polluted":true},' +
    '"steps":[{"kind":"silence","durationSec":10,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}]}}';
  const out = parseSingleCustomRitualFile(raw);
  assert.equal(out.ok, true);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.getPrototypeOf(out.ritual), Object.prototype);
  assert.equal(Object.prototype.hasOwnProperty.call(out.ritual, '__proto__'), false);
  assert.deepEqual(out.ritual.steps[0], { kind: 'silence', durationSec: 10 });

  const kindProto = parseSingleCustomRitualFile(
    envelope({ ...portable(), steps: [{ kind: '__proto__' }] })
  );
  assert.equal(kindProto.errorCode, E.INVALID_STEP_KIND);
  assert.equal({}.polluted, undefined);
});

test('import: failures never leak raw error messages', () => {
  const inputs = ['{"a":', 'x', envelope({ ...portable(), steps: [{ kind: 'silence', durationSec: -1 }] })];
  for (const input of inputs) {
    const out = parseSingleCustomRitualFile(input);
    assert.equal(out.ok, false);
    assert.deepEqual(Object.keys(out).sort(), ['errorCode', 'ok']);
    assert.equal(typeof out.errorCode, 'string');
    assert.equal(/JSON|Unexpected|position|SyntaxError/.test(out.errorCode), false);
  }
});

// ---------------------------------------------------------------- sort

const LIB = [
  { id: 'a', title: 'beta', updatedAt: '2026-12-01T00:00:00.000Z', steps: [{ kind: 'silence', durationSec: 300 }] },
  { id: 'b', title: 'Alpha', updatedAt: '2026-12-05T00:00:00.000Z', steps: [{ kind: 'silence', durationSec: 60 }] },
  { id: 'c', title: '  gamma ', createdAt: '2026-12-03T00:00:00.000Z', steps: [{ kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 2 }] },
  { id: 'd', title: 'delta', steps: [{ kind: 'bell', role: 'open' }, { kind: 'prompt', text: 'hi' }] }
];
const ids = (list) => list.map((x) => (x && x.id) || null);

test('sort: constants', () => {
  assert.deepEqual([...CUSTOM_RITUAL_SORT_MODES], ['recent', 'title', 'duration', 'manual']);
});

test('sort: manual keeps order and returns a new array', () => {
  const out = sortCustomRituals(LIB, 'manual');
  assert.notEqual(out, LIB);
  assert.deepEqual(ids(out), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids(sortCustomRituals(LIB)), ['a', 'b', 'c', 'd']);
});

test('sort: recent descending, undated last, lastUsedAt preferred', () => {
  const list = [
    ...LIB,
    { id: 'e', title: 'eps', lastUsedAt: Date.parse('2026-12-10T00:00:00.000Z'), updatedAt: '2020-01-01T00:00:00.000Z', steps: [] },
    { id: 'f', title: 'zeta', updatedAt: 'not-a-date', steps: [] }
  ];
  assert.deepEqual(ids(sortCustomRituals(list, 'recent')), ['e', 'b', 'c', 'a', 'd', 'f']);
});

test('sort: recent ties keep original order', () => {
  const list = [
    { id: 'x', updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'y', updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'z', updatedAt: '2026-12-01T00:00:00.000Z' }
  ];
  assert.deepEqual(ids(sortCustomRituals(list, 'recent')), ['x', 'y', 'z']);
});

test('sort: title case-insensitive, trimmed, stable ties', () => {
  assert.deepEqual(ids(sortCustomRituals(LIB, 'title')), ['b', 'a', 'd', 'c']);
  const ties = [
    { id: 'p', title: 'Same' },
    { id: 'q', title: 'same ' },
    { id: 'r', title: 'SAME' }
  ];
  assert.deepEqual(ids(sortCustomRituals(ties, 'title')), ['p', 'q', 'r']);
});

test('sort: duration ascending, invalid durations ignored, stable ties', () => {
  assert.deepEqual(ids(sortCustomRituals(LIB, 'duration')), ['d', 'c', 'b', 'a']);
  assert.equal(
    customRitualTotalDurationSec({
      steps: [
        { kind: 'silence', durationSec: Number.NaN },
        { kind: 'silence', durationSec: -10 },
        { kind: 'silence', durationSec: Infinity },
        { kind: 'silence', durationSec: 20 },
        { kind: 'breath', inhaleSec: 'x', holdSec: 1, exhaleSec: 1, waitSec: 0, rounds: Number.NaN },
        null
      ]
    }),
    22
  );
});

test('sort: never mutates input array or items', () => {
  const snapshot = JSON.stringify(LIB);
  const frozen = Object.freeze(LIB.map((x) => Object.freeze({ ...x })));
  for (const mode of CUSTOM_RITUAL_SORT_MODES) {
    const out = sortCustomRituals(frozen, mode);
    assert.notEqual(out, frozen);
    assert.equal(out.length, frozen.length);
  }
  sortCustomRituals(LIB, 'recent');
  sortCustomRituals(LIB, 'title');
  sortCustomRituals(LIB, 'duration');
  assert.equal(JSON.stringify(LIB), snapshot);
  assert.deepEqual(ids(LIB), ['a', 'b', 'c', 'd']);
});

test('sort: malformed items, unknown mode, non-array list', () => {
  const weird = [null, { id: 'n', title: 5 }, 'str', undefined, { id: 'ok', title: 'a', steps: 'bad' }, 7];
  for (const mode of ['recent', 'title', 'duration', 'manual', 'bogus', null, 42]) {
    const out = sortCustomRituals(weird, mode);
    assert.equal(out.length, weird.length);
  }
  assert.deepEqual(ids(sortCustomRituals(weird, 'bogus')), [null, 'n', null, null, 'ok', null]);
  assert.deepEqual(sortCustomRituals(null, 'title'), []);
  assert.deepEqual(sortCustomRituals(undefined), []);
  assert.deepEqual(sortCustomRituals({ length: 2 }, 'recent'), []);
  assert.deepEqual(sortCustomRituals('abc', 'recent'), []);
});
