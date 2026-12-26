/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guard: custom-ritual share / import codec + client resilience.
 * Malformed codes, invalid step arrays, offline / timeout / 5xx / 429 / 404,
 * empty or malformed responses must resolve to controlled product codes, never
 * leak raw error text, and never pollute the local custom-ritual library.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_STORAGE_KEY,
  readCustomRitualLibrary
} from './customRitualStore.js';
import {
  classifyCustomRitualShareError,
  createCustomRitualCloudShare,
  fetchCustomRitualCloudShare,
  revokeCustomRitualCloudShare,
  saveCustomRitualShareRecord,
  getCustomRitualShareRecord
} from './customRitualShareClient.js';
import {
  validateCustomRitualSharePayload,
  buildCustomRitualSharePayload
} from './customRitualSharePayload.js';
import {
  loadCustomRitualSharePreview,
  parseCustomRitualShareInput,
  saveCustomRitualShareToLibrary
} from './customRitualShareReceive.js';

const SHARE_ID = 'AbCdefghij12';

function memoryStorage(seed = {}) {
  const map = { ...seed };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null),
    setItem: (key, value) => {
      map[key] = String(value);
    },
    removeItem: (key) => {
      delete map[key];
    },
    dump: () => ({ ...map })
  };
}

function ritual(overrides = {}) {
  return {
    title: 'Evening close',
    locale: 'en',
    ambientSoundId: 'rain',
    steps: [
      { kind: 'bell', role: 'open' },
      { kind: 'silence', durationSec: 60 }
    ],
    ...overrides
  };
}

function envelope(ritualOverrides = {}) {
  return {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'Evening close',
      locale: 'en',
      ambientSoundId: 'rain',
      steps: [{ kind: 'silence', durationSec: 60 }],
      ...ritualOverrides
    }
  };
}

const RAW_TEXT_RE =
  /Failed to fetch|HTTP \d{3}|abort|ECONN|ENOTFOUND|ETIMEDOUT|KV |\d+\.\d+\.\d+\.\d+|@|stack|TypeError|DOMException|OperationError|too many|not found/i;

function networkErrors() {
  return {
    offline: new TypeError('Failed to fetch'),
    abort: Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' }),
    timeout: Object.assign(new Error('timeout'), { status: 408 }),
    http500: Object.assign(new Error('KV GET failed internal 10.0.0.1 admin@example.com'), { status: 500 }),
    http502: Object.assign(new Error('HTTP 502'), { status: 502 }),
    http503: Object.assign(new Error('HTTP 503'), { status: 503 }),
    http504: Object.assign(new Error('<html>504 Gateway Timeout</html>'), { status: 504 }),
    http429: Object.assign(new Error('Too many requests; limit is 10 per minute'), { status: 429 }),
    http404: Object.assign(new Error('Share not found'), { status: 404 })
  };
}

const EXPECTED_KIND = {
  offline: 'network',
  abort: 'network',
  timeout: 'network',
  http500: 'generic',
  http502: 'generic',
  http503: 'generic',
  http504: 'generic',
  http429: 'rate_limited',
  http404: 'not_found'
};

test('parse: empty, whitespace, non-string, truncated, oversized and malformed inputs are rejected with controlled reasons', () => {
  for (const raw of ['', '   ', '\n\t', null, undefined]) {
    assert.deepEqual(parseCustomRitualShareInput(raw), { ok: false, reason: 'empty' });
  }
  const bad = [
    12345,
    {},
    [],
    true,
    'abc',
    'short1234',
    'x'.repeat(33),
    'x'.repeat(200000),
    'https://example.com/?product=1&practiceShare=',
    'https://example.com/?product=1&practiceShare=abc',
    'https://example.com/?product=1&practiceShare=' + 'a'.repeat(40),
    'practiceShare=%E0%A4%A',
    'http://[bad',
    '<script>alert(1)</script>',
    '{"kind":"custom-ritual-share","shareVersion":1}',
    'AbCdefghij12 extra words',
    'AbCdefghij!2'
  ];
  for (const raw of bad) {
    const parsed = parseCustomRitualShareInput(raw);
    assert.equal(parsed.ok, false, String(raw).slice(0, 60));
    assert.ok(['invalid', 'empty'].includes(parsed.reason), String(parsed.reason));
  }
  assert.deepEqual(parseCustomRitualShareInput(`  ${SHARE_ID}  `), { ok: true, shareId: SHARE_ID });
  assert.deepEqual(
    parseCustomRitualShareInput(`https://example.com/?product=1&practiceShare=${SHARE_ID}`),
    { ok: true, shareId: SHARE_ID }
  );
});

test('validate: invalid step arrays and fields reject with controlled reasons and never throw', () => {
  const cases = {
    zeroSteps: envelope({ steps: [] }),
    nonArraySteps: envelope({ steps: { kind: 'bell' } }),
    stringSteps: envelope({ steps: 'bell' }),
    tooMany: envelope({ steps: Array.from({ length: 13 }, () => ({ kind: 'bell', role: 'open' })) }),
    nullStep: envelope({ steps: [null] }),
    arrayStep: envelope({ steps: [[]] }),
    unknownKind: envelope({ steps: [{ kind: 'explode' }] }),
    ambientKind: envelope({ steps: [{ kind: 'ambient' }] }),
    emptyPrompt: envelope({ steps: [{ kind: 'prompt', text: '   ' }] }),
    missingRitual: { kind: 'custom-ritual-share', shareVersion: 1 },
    arrayRitual: { kind: 'custom-ritual-share', shareVersion: 1, ritual: [] },
    futureVersion: { ...envelope(), shareVersion: 2 },
    zhLocale: envelope({ locale: 'zh' })
  };
  for (const [name, payload] of Object.entries(cases)) {
    const result = validateCustomRitualSharePayload(payload);
    assert.equal(result.ok, false, name);
    assert.equal(result.payload, null, name);
    assert.equal(typeof result.reason, 'string', name);
    assert.ok(!RAW_TEXT_RE.test(result.reason) || result.reason === 'not_found', name);
  }
  for (const raw of [null, undefined, 'str', 42, [], true]) {
    assert.equal(validateCustomRitualSharePayload(raw).ok, false);
  }
});

test('validate: negative / zero / NaN / Infinity durations normalize to finite safe values; oversized text is clipped', () => {
  const result = validateCustomRitualSharePayload(
    envelope({
      title: 'T'.repeat(500),
      steps: [
        { kind: 'silence', durationSec: -5 },
        { kind: 'silence', durationSec: 0 },
        { kind: 'silence', durationSec: 'NaN' },
        { kind: 'silence', durationSec: Infinity },
        { kind: 'breath', inhaleSec: -1, holdSec: NaN, exhaleSec: 'x', waitSec: -3, rounds: 0 },
        { kind: 'prompt', text: '<b>' + 'p'.repeat(500) + '</b>' }
      ]
    })
  );
  assert.equal(result.ok, true);
  assert.equal(result.payload.ritual.title.length, 40);
  for (const step of result.payload.ritual.steps) {
    for (const [key, value] of Object.entries(step)) {
      if (typeof value === 'number') {
        assert.ok(Number.isFinite(value) && value >= 0, `${key}=${value}`);
      }
    }
  }
  const prompt = result.payload.ritual.steps.at(-1);
  assert.equal(prompt.kind, 'prompt');
  assert.ok(prompt.text.length <= 120);
  assert.ok(!prompt.text.includes('<'));
});

test('validate: __proto__ / constructor / prototype keys are dropped and never pollute Object.prototype', () => {
  const raw = JSON.parse(
    '{"kind":"custom-ritual-share","shareVersion":1,"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"ritual":{"schemaVersion":1,"title":"T","locale":"en","prototype":{"polluted":"yes"},"steps":[{"kind":"bell","role":"open","__proto__":{"polluted":"yes"},"constructor":"x"}]}}'
  );
  const result = validateCustomRitualSharePayload(raw);
  assert.equal(result.ok, true);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  const step = result.payload.ritual.steps[0];
  assert.deepEqual(Object.keys(step).sort(), ['kind', 'role']);
  assert.equal(Object.getPrototypeOf(step), Object.prototype);
  assert.deepEqual(Object.keys(result.payload).sort(), ['kind', 'ritual', 'shareVersion']);
});

test('build: export path rejects non-object rituals without throwing', () => {
  for (const raw of [null, undefined, 'x', 1, []]) {
    assert.equal(buildCustomRitualSharePayload(raw).ok, false);
  }
});

test('create: offline / timeout / 5xx / 429 map to controlled codes, reason never echoes raw error text, nothing stored', async () => {
  for (const [name, err] of Object.entries(networkErrors())) {
    const storage = memoryStorage();
    const result = await createCustomRitualCloudShare({
      ritual: ritual(),
      ritualId: 'crt_1',
      storage,
      postJson: async () => {
        throw err;
      }
    });
    assert.equal(result.ok, false, name);
    assert.equal(result.errorKind, EXPECTED_KIND[name], name);
    assert.equal(result.reason, result.errorKind, name);
    assert.ok(!RAW_TEXT_RE.test(result.reason), `${name}: ${result.reason}`);
    assert.equal(getCustomRitualShareRecord('crt_1', storage), null, name);
  }
});

test('fetch: offline / timeout / 5xx / 429 / 404 map to controlled codes without raw text', async () => {
  for (const [name, err] of Object.entries(networkErrors())) {
    const result = await fetchCustomRitualCloudShare({
      shareId: SHARE_ID,
      getJson: async () => {
        throw err;
      }
    });
    assert.equal(result.ok, false, name);
    assert.equal(result.errorKind, EXPECTED_KIND[name], name);
    assert.equal(result.reason, result.errorKind, name);
    assert.ok(!RAW_TEXT_RE.test(result.reason), name);
  }
  const invalid = await fetchCustomRitualCloudShare({ shareId: 'bad', getJson: async () => ({}) });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errorKind, 'invalid');
});

test('revoke: failures map to controlled codes and keep the local mapping for retry', async () => {
  for (const [name, err] of Object.entries(networkErrors())) {
    if (name === 'http404') continue;
    const storage = memoryStorage();
    saveCustomRitualShareRecord('crt_1', { shareId: SHARE_ID, editToken: 'tok' }, storage);
    const result = await revokeCustomRitualCloudShare({
      ritualId: 'crt_1',
      storage,
      postJson: async () => {
        throw err;
      }
    });
    assert.equal(result.ok, false, name);
    assert.equal(result.errorKind, EXPECTED_KIND[name], name);
    assert.equal(result.reason, result.errorKind, name);
    assert.ok(!RAW_TEXT_RE.test(result.reason), name);
    assert.ok(getCustomRitualShareRecord('crt_1', storage), name);
  }
});

test('classify: AbortError without status and unconfigured map to gentle kinds', () => {
  assert.equal(
    classifyCustomRitualShareError(Object.assign(new Error('aborted'), { name: 'AbortError' })),
    'network'
  );
  assert.equal(classifyCustomRitualShareError(new Error('cloud_api_unconfigured')), 'unconfigured');
  assert.equal(classifyCustomRitualShareError(undefined), 'network');
});

test('preview: empty / 204 / HTML / malformed / corrupt cloud payloads resolve invalid and never write the library', async () => {
  const responses = {
    empty: null,
    undef: undefined,
    str: '<html>502 Bad Gateway</html>',
    arr: [],
    num: 7,
    noKind: {},
    future: { ...envelope(), shareVersion: 99 },
    badSteps: envelope({ steps: 'nope' }),
    zeroSteps: envelope({ steps: [] }),
    badLocale: envelope({ locale: 'zz', title: 5 }),
    proto: JSON.parse(
      '{"kind":"custom-ritual-share","shareVersion":1,"ritual":{"schemaVersion":1,"title":"T","locale":"en","steps":[{"kind":"nope","__proto__":{"polluted":"yes"}}]}}'
    )
  };
  for (const [name, data] of Object.entries(responses)) {
    const storage = memoryStorage();
    const before = JSON.stringify(storage.dump());
    const result = await loadCustomRitualSharePreview({
      shareId: SHARE_ID,
      getJson: async () => data
    });
    assert.equal(result.ok, false, name);
    assert.equal(result.errorKind, 'invalid', name);
    assert.equal(result.payload, null, name);
    assert.equal(typeof result.reason, 'string', name);
    assert.equal(JSON.stringify(storage.dump()), before, name);
    assert.equal(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY), null, name);
  }
  assert.equal({}.polluted, undefined);
});

test('preview: network failures propagate controlled errorKind and reason; bad pasted input never fetches', async () => {
  for (const [name, err] of Object.entries(networkErrors())) {
    const result = await loadCustomRitualSharePreview({
      rawInput: `https://example.com/?product=1&practiceShare=${SHARE_ID}`,
      getJson: async () => {
        throw err;
      }
    });
    assert.equal(result.ok, false, name);
    assert.equal(result.errorKind, EXPECTED_KIND[name], name);
    assert.equal(result.reason, result.errorKind, name);
  }
  let fetched = 0;
  const bad = await loadCustomRitualSharePreview({
    rawInput: 'not a share',
    getJson: async () => {
      fetched += 1;
      return envelope();
    }
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.errorKind, 'invalid');
  assert.equal(fetched, 0);
});

test('preview success then explicit save adds exactly one new user row; invalid payload save leaves library untouched', async () => {
  const storage = memoryStorage();
  const preview = await loadCustomRitualSharePreview({
    shareId: SHARE_ID,
    getJson: async () => envelope()
  });
  assert.equal(preview.ok, true);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 0);
  const saved = saveCustomRitualShareToLibrary(preview.payload, storage);
  assert.equal(saved.ok, true);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 1);

  const snapshot = storage.getItem(CUSTOM_RITUAL_STORAGE_KEY);
  for (const bad of [null, {}, { ritual: null }, { ritual: { title: '', steps: [] } }, { ritual: { title: 'X', steps: [{ kind: 'nope' }] } }]) {
    const res = saveCustomRitualShareToLibrary(bad, storage);
    assert.equal(res.ok, false);
    assert.equal(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY), snapshot);
  }
});
