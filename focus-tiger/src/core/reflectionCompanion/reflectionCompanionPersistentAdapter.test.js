/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

import {
  REFLECTION_MOMENTS_STORAGE_KEY as KEY,
  createPersistentReflectionCompanionAdapter,
  defaultPersistentReflectionCompanionState as empty
} from './reflectionCompanionPersistentAdapter.js';
import {
  createMemoryReflectionCompanionAdapter,
  normalizeReflectionCompanionState,
  readReflectionCompanionState,
  writeReflectionCompanionState
} from './reflectionCompanionStore.js';
import { exportReflectionMomentPayload, setPatternOptIn } from './reflectionCompanionPatterns.js';

const CRISIS = 'I want to kill myself';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
}

function moment(n = 1, overrides = {}) {
  return {
    id: `confide-reflection-${n}`,
    kind: 'moment',
    origin: 'confide',
    text: 'I realized I feel calmer after a quiet walk.',
    savedAt: '2026-12-29T09:00:00.000Z',
    locale: 'en',
    edited: false,
    userSaved: true,
    userConfirmed: true,
    ...overrides
  };
}

function observation(overrides = {}) {
  return {
    id: 'rc-pattern-1',
    status: 'confirmed',
    observationText: '  I wonder if walking helps.  ',
    evidence: [
      { text: ' I walked by the river. ', at: '2026-12-27T09:00:00.000Z', source: 'user', extra: 'drop' },
      { text: 'I walked in the park.', at: '2026-12-28T09:00:00.000Z' }
    ],
    locale: 'en',
    capabilityId: null,
    createdAt: '2026-12-28T10:00:00.000Z',
    corrected: false,
    confirmedAt: '2026-12-28T10:01:00.000Z',
    ...overrides
  };
}

test('matches the memory adapter read, write and clear interface', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const memory = createMemoryReflectionCompanionAdapter();
  for (const method of ['read', 'write', 'clear']) {
    assert.equal(typeof adapter[method], 'function');
    assert.equal(typeof memory[method], 'function');
  }
  assert.deepEqual(adapter.read(), empty());
  assert.equal(storage.getItem(KEY), null);
  adapter.write({ ...empty(), moments: [moment()], nextMomentSeq: 2 });
  assert.equal(KEY, 'focus-tiger.reflection-moments.v1');
  assert.deepEqual(adapter.read().moments, [moment()]);
  adapter.clear();
  assert.equal(storage.getItem(KEY), null);
  assert.deepEqual(adapter.read(), empty());
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('confirmed moments and nextMomentSeq survive a simulated reload in a new process', () => {
  const dir = mkdtempSync(join(tmpdir(), 'reflection-moments-'));
  try {
    const file = join(dir, 'storage.json');
    const modulePath = fileURLToPath(new URL('./reflectionCompanionPersistentAdapter.js', import.meta.url));
    const moduleUrl = pathToFileURL(modulePath).href;
    const setup = `
      import fs from 'node:fs';
      import { createPersistentReflectionCompanionAdapter as create } from ${JSON.stringify(moduleUrl)};
      const file = ${JSON.stringify(file)};
      const storage = {
        getItem() { return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; },
        setItem(k, v) { fs.writeFileSync(file, v); },
        removeItem() { fs.rmSync(file, { force: true }); }
      };
      const adapter = create({ storage });
    `;
    const saved = [
      moment(1),
      moment(2, { text: '  散歩のあとは、少し落ち着ける。  ', locale: 'ja', edited: true }),
      moment(3, { text: '我发现慢慢走路会让我平静下来。', locale: 'zh' })
    ];
    const state = { optInEnabled: false, observations: [], nextSeq: 1, moments: saved, nextMomentSeq: 9 };
    execFileSync(process.execPath, ['--input-type=module', '-e', setup + `adapter.write(${JSON.stringify(state)});`]);
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', setup + 'process.stdout.write(JSON.stringify(adapter.read()));'], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(out), state);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('uses default localStorage and returns independent copies', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = memoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const first = createPersistentReflectionCompanionAdapter();
    const input = { ...empty(), moments: [moment()], nextMomentSeq: 2 };
    first.write(input);
    input.moments[0].text = 'changed outside';
    const read = createPersistentReflectionCompanionAdapter().read();
    assert.equal(read.moments[0].text, moment().text);
    read.moments[0].text = 'changed after reading';
    assert.equal(first.read().moments[0].text, moment().text);
    first.clear();
    assert.deepEqual(first.read(), empty());
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('corrupt data returns an empty state without throwing', () => {
  const cases = [
    '',
    '{broken',
    'null',
    '[]',
    '"text"',
    '42',
    'true',
    JSON.stringify({ moments: 'bad' }),
    JSON.stringify({ moments: {} }),
    JSON.stringify({ observations: 'bad' }),
    JSON.stringify({ moments: [moment()], nextMomentSeq: '2' }),
    JSON.stringify({ moments: [moment()], nextMomentSeq: -1 })
  ];
  for (const raw of cases) {
    const storage = memoryStorage({ [KEY]: raw });
    const adapter = createPersistentReflectionCompanionAdapter({ storage });
    assert.deepEqual(adapter.read(), empty(), raw);
    assert.equal(storage.getItem(KEY), raw, 'reading does not rewrite storage');
  }
  const storage = memoryStorage({ [KEY]: '{broken' });
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  adapter.write({ ...empty(), moments: [moment()], nextMomentSeq: 2 });
  assert.deepEqual(adapter.read().moments, [moment()]);
});

test('unreadable storage returns empty and write failures expose only a generic error', () => {
  const fail = () => { throw new Error('underlying private detail'); };
  const broken = createPersistentReflectionCompanionAdapter({
    storage: { getItem: fail, setItem: fail, removeItem: fail }
  });
  const missing = createPersistentReflectionCompanionAdapter({ storage: null });
  for (const adapter of [broken, missing]) {
    assert.deepEqual(adapter.read(), empty());
    assert.throws(() => adapter.write(empty()), { message: 'reflection_moments_write_failed' });
    assert.throws(() => adapter.clear(), { message: 'reflection_moments_clear_failed' });
    assert.equal(writeReflectionCompanionState(adapter, empty()), false);
  }
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  adapter.write({ ...empty(), moments: [moment()], nextMomentSeq: 2 });
  const before = storage.getItem(KEY);
  for (const invalid of [null, [], 'text', { moments: 'bad' }]) {
    assert.throws(() => adapter.write(invalid), { message: 'reflection_moments_write_failed' });
  }
  assert.equal(storage.getItem(KEY), before);
});

test('normalizes observations with existing rules without dropping moments', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const observations = [
    observation({ privateNote: 'drop me' }),
    observation({ id: 'pending', status: 'pending' }),
    observation({ id: 'invalid', evidence: [] }),
    null
  ];
  const state = {
    optInEnabled: true,
    observations,
    nextSeq: 7,
    moments: [moment(4)],
    nextMomentSeq: 8
  };
  const original = structuredClone(state);
  adapter.write(state);
  assert.deepEqual(state, original);

  const expectedObservations = normalizeReflectionCompanionState(state);
  assert.equal(expectedObservations.moments, undefined, 'legacy normalizer still drops moments');
  const read = createPersistentReflectionCompanionAdapter({ storage }).read();
  assert.deepEqual(read, {
    ...expectedObservations,
    moments: [moment(4)],
    nextMomentSeq: 8
  });

  storage.setItem(KEY, JSON.stringify(state));
  assert.deepEqual(adapter.read(), read);
});

test('existing pattern updates preserve moments unless moments are explicitly removed', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  adapter.write({
    optInEnabled: true,
    observations: [observation()],
    nextSeq: 2,
    moments: [moment()],
    nextMomentSeq: 5
  });
  setPatternOptIn(adapter, false);
  assert.equal(adapter.read().optInEnabled, false);
  assert.deepEqual(adapter.read().moments, [moment()]);
  assert.equal(adapter.read().nextMomentSeq, 5);

  adapter.write({ ...adapter.read(), moments: [] });
  assert.deepEqual(adapter.read().moments, []);
  assert.equal(adapter.read().nextMomentSeq, 5);
  assert.equal(readReflectionCompanionState(adapter).optInEnabled, false);
});

test('stores only explicitly confirmed moments', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const unconfirmed = moment(2);
  delete unconfirmed.userSaved;
  delete unconfirmed.userConfirmed;
  const moments = [
    moment(1),
    unconfirmed,
    moment(3, { userConfirmed: false, userSaved: false }),
    moment(4, { userConfirmed: 'yes', userSaved: false }),
    moment(5, { status: 'pending' }),
    moment(6, { text: '   ' }),
    moment(7, { text: { conversation: 'nested private content' } }),
    moment(8, { id: { nested: true } }),
    null,
    'plain text'
  ];
  adapter.write({ ...empty(), moments, nextMomentSeq: 9 });
  assert.deepEqual(adapter.read().moments, [moment()]);
});

test('keeps confirmed pattern moment payloads without copying their evidence', () => {
  const memory = createMemoryReflectionCompanionAdapter({
    optInEnabled: true,
    observations: [observation()],
    nextSeq: 2
  });
  const payload = exportReflectionMomentPayload(memory, 'rc-pattern-1');
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  adapter.write({ ...empty(), moments: [payload], nextMomentSeq: 2 });
  const { evidence, ...expected } = payload;
  assert.equal(evidence.length, 2);
  assert.deepEqual(adapter.read().moments, [expected]);
});

test('strips Confide originals, Yin replies and conversation context on write and read', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const privateData = {
    originalText: 'PRIVATE original confide',
    yinReply: 'PRIVATE yin reply',
    reply: 'PRIVATE reply',
    context: { text: 'PRIVATE context' },
    conversation: ['PRIVATE conversation'],
    turns: [{ text: 'PRIVATE turn' }],
    sourceTexts: ['PRIVATE source']
  };
  const state = {
    ...empty(),
    ...privateData,
    moments: [moment(1, { edited: true, ...privateData })],
    nextMomentSeq: 2
  };
  adapter.write(state);
  assert.equal(storage.getItem(KEY).includes('PRIVATE'), false);
  assert.deepEqual(adapter.read().moments, [moment(1, { edited: true })]);

  storage.setItem(KEY, JSON.stringify(state));
  assert.equal(JSON.stringify(adapter.read()).includes('PRIVATE'), false);
  assert.deepEqual(adapter.read().moments, [moment(1, { edited: true })]);
});

test('does not persist or return crisis content', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const blocked = [
    moment(2, { text: CRISIS }),
    moment(3, { text: '死にたい', locale: 'ja' }),
    moment(4, { semanticCrisis: true }),
    moment(5, { crisis: true }),
    moment(6, { isCrisis: true }),
    moment(7, { crisisBlocked: true }),
    moment(8, { verdict: 'late_crisis' }),
    moment(9, { route: 'safety_redirect' }),
    moment(10, { route: 'safety_care' }),
    moment(11, { originalText: CRISIS }),
    moment(12, { triggersGenerationLock: true })
  ];
  const observations = [
    observation(),
    observation({ id: 'crisis-observation', observationText: CRISIS }),
    observation({
      id: 'crisis-evidence',
      evidence: [
        { text: CRISIS, at: '2026-12-27' },
        { text: 'I walked in the park.', at: '2026-12-28' }
      ]
    }),
    observation({ id: 'flagged', semanticCrisis: true })
  ];
  const state = {
    optInEnabled: true,
    observations,
    nextSeq: 5,
    moments: [moment(1), ...blocked],
    nextMomentSeq: 13
  };
  adapter.write(state);
  assert.deepEqual(adapter.read().moments, [moment(1)]);
  assert.deepEqual(adapter.read().observations.map((row) => row.id), ['rc-pattern-1']);
  assert.equal(storage.getItem(KEY).includes(CRISIS), false);

  storage.setItem(KEY, JSON.stringify(state));
  assert.deepEqual(adapter.read().moments, [moment(1)]);
  assert.deepEqual(adapter.read().observations.map((row) => row.id), ['rc-pattern-1']);

  adapter.write({ ...empty(), moments: [moment(1)], nextMomentSeq: 2 });
  const before = storage.getItem(KEY);
  assert.throws(
    () => adapter.write({ ...empty(), semanticCrisis: true, moments: [moment(20)] }),
    { message: 'reflection_moments_write_failed' }
  );
  assert.equal(storage.getItem(KEY), before);
});

test('crisis checker errors and non-boolean results fail closed', () => {
  for (const crisisChecker of [
    () => { throw new Error('check failed'); },
    () => undefined,
    () => 'no'
  ]) {
    const storage = memoryStorage();
    const adapter = createPersistentReflectionCompanionAdapter({ storage, crisisChecker });
    const state = {
      optInEnabled: true,
      observations: [observation()],
      nextSeq: 2,
      moments: [moment()],
      nextMomentSeq: 2
    };
    adapter.write(state);
    assert.deepEqual(JSON.parse(storage.getItem(KEY)).moments, []);
    assert.deepEqual(JSON.parse(storage.getItem(KEY)).observations, []);
    storage.setItem(KEY, JSON.stringify(state));
    assert.deepEqual(adapter.read().moments, []);
  }
});

test('local backup exports and restores confirmed moments, but cloud snapshot excludes them', async () => {
  const { createPracticeExportPayload, validatePracticeImportPayload, importPracticeSnapshotAtomic } =
    await import('../practiceBackup/practiceBackupLocalIo.js');
  const snapshotModule = await import('../practiceBackup/practiceBackupSnapshot.js');
  const source = memoryStorage();
  const state = { ...empty(), moments: [moment()], nextMomentSeq: 4 };
  createPersistentReflectionCompanionAdapter({ storage: source }).write(state);

  const payload = await createPracticeExportPayload(source);
  assert.deepEqual(payload.snapshot.stores[KEY], state);
  const validated = validatePracticeImportPayload(payload.json);
  assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);

  const target = memoryStorage();
  const imported = await importPracticeSnapshotAtomic(target, validated.snapshot);
  assert.equal(imported.ok, true, imported.ok ? '' : imported.reason);
  assert.deepEqual(createPersistentReflectionCompanionAdapter({ storage: target }).read(), state);

  const cloud = snapshotModule.serializePracticeBackupCloudSnapshot(source);
  assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, KEY), false);

  // Tampered backup content is filtered both when parsed and when applied.
  const tampered = JSON.parse(payload.json);
  tampered.stores[KEY].moments = [
    moment(1, { originalText: 'PRIVATE original', yinReply: 'PRIVATE reply' }),
    moment(2, { text: CRISIS })
  ];
  const cleaned = validatePracticeImportPayload(JSON.stringify(tampered));
  assert.equal(cleaned.ok, true);
  assert.deepEqual(cleaned.snapshot.stores[KEY].moments, [moment(1)]);
  assert.equal(JSON.stringify(cleaned.snapshot).includes('PRIVATE'), false);

  const direct = memoryStorage();
  assert.equal((await importPracticeSnapshotAtomic(direct, tampered)).ok, true);
  assert.equal(direct.getItem(KEY).includes('PRIVATE'), false);
  assert.equal(direct.getItem(KEY).includes(CRISIS), false);

  const malformed = JSON.parse(payload.json);
  malformed.stores[KEY].moments = 'bad';
  assert.equal(validatePracticeImportPayload(JSON.stringify(malformed)).ok, false);

  // Backups made before this key existed restore without deleting current moments.
  for (const removeImprint of [false, true]) {
    const legacy = JSON.parse(payload.json);
    delete legacy.stores[KEY];
    delete legacy.stores['focus-tiger.quiet-moments.v1'];
    delete legacy.stores['focus-tiger.apple-focus.v1'];
    delete legacy.stores['focus-tiger.quiet-wisdom-collection.v1'];
    if (removeImprint) delete legacy.stores['focus-tiger.practice-imprint.v1'];
    const parsed = validatePracticeImportPayload(JSON.stringify(legacy));
    assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.reason);

    const existing = memoryStorage();
    createPersistentReflectionCompanionAdapter({ storage: existing }).write(state);
    const before = existing.getItem(KEY);
    assert.equal((await importPracticeSnapshotAtomic(existing, parsed.snapshot)).ok, true);
    assert.equal(existing.getItem(KEY), before);

    snapshotModule.writePracticeBackupStoresRaw(existing, parsed.snapshot);
    assert.equal(existing.getItem(KEY), before);
  }

  // A current backup explicitly without saved moments still restores that empty value.
  const none = await createPracticeExportPayload(memoryStorage());
  const noneParsed = validatePracticeImportPayload(none.json);
  assert.equal(noneParsed.ok, true);
  assert.equal((await importPracticeSnapshotAtomic(target, noneParsed.snapshot)).ok, true);
  assert.equal(target.getItem(KEY), null);
});
