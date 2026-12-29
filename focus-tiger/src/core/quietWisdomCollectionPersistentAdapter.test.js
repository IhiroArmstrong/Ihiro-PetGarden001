/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  QUIET_WISDOM_COLLECTION_STORAGE_KEY as KEY,
  createPersistentQuietWisdomCollectionAdapter,
  sanitizeQuietWisdomCollectionBackupValue
} from './quietWisdomCollectionPersistentAdapter.js';
import { createQuietWisdomCollectionStore } from './quietWisdomCards/quietWisdomCollectionStore.js';
import {
  getQuietWisdomSessionStore,
  readQuietWisdomSessionCards,
  saveQuietWisdomSnapshot
} from './quietWisdomCards/quietWisdomCollectionSession.js';
import { clearAllFocusTigerLocalState } from './localStateKeys.js';

const SAFE = 'I can pause and listen.';
const SAFE2 = 'A slow breath is enough for now.';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
}

function persistedStore(storage) {
  return createQuietWisdomCollectionStore({
    storage: createPersistentQuietWisdomCollectionAdapter({ storage })
  });
}

test('registered key follows the focus-tiger.*.v1 naming style', () => {
  assert.equal(KEY, 'focus-tiger.quiet-wisdom-collection.v1');
});

test('saved cards survive re-initializing the store on the same storage', () => {
  const storage = memoryStorage();
  const first = persistedStore(storage);
  const saved = first.save({ text: SAFE, confirmed: true, aspect: '16:10' });
  assert.equal(saved.ok, true);
  assert.equal(first.save({ text: SAFE2, confirmed: true }).ok, true);
  assert.deepEqual([...storage.map.keys()], [KEY]);

  // Simulated reload: a brand-new store and adapter over the same storage.
  const reloaded = persistedStore(storage);
  const cards = reloaded.list();
  assert.equal(cards.length, 2);
  assert.deepEqual(cards.map((c) => c.text).sort(), [SAFE, SAFE2].sort());
  assert.equal(cards.find((c) => c.text === SAFE).aspect, '16:10');
  assert.equal(cards.find((c) => c.text === SAFE).id, saved.item.id);
});

test('unconfirmed words are never persisted', () => {
  const storage = memoryStorage();
  const store = persistedStore(storage);
  assert.equal(store.save({ text: SAFE }).ok, false);
  assert.equal(storage.getItem(KEY), null);
});

test('corrupt JSON and non-array payloads fall back to an empty collection', () => {
  for (const bad of ['{not json', '"text"', '42', '{"cards":[]}', 'null']) {
    const storage = memoryStorage({ [KEY]: bad });
    const store = persistedStore(storage);
    assert.deepEqual(store.list(), [], bad);
    assert.equal(store.save({ text: SAFE, confirmed: true }).ok, true, bad);
    assert.equal(persistedStore(storage).list().length, 1, bad);
  }
});

test('abnormal rows are dropped while valid saved cards are kept', () => {
  const rows = [
    { id: 'ok-1', text: SAFE, createdAt: '2026-12-29T08:00:00.000Z', aspect: '4:5' },
    { id: 'ok-1', text: 'duplicate', createdAt: '2026-12-29T08:00:00.000Z', aspect: '4:5' },
    { id: '', text: SAFE, createdAt: '2026-12-29T08:00:00.000Z', aspect: '4:5' },
    { id: 'bad-aspect', text: SAFE, createdAt: '2026-12-29T08:00:00.000Z', aspect: '1:1' },
    { id: 'bad-date', text: SAFE, createdAt: 'yesterday', aspect: '4:5' },
    { id: 'draft', text: SAFE, createdAt: '2026-12-29T08:00:00.000Z', aspect: '4:5', confirmed: false },
    'string-row',
    null
  ];
  const storage = memoryStorage({ [KEY]: JSON.stringify(rows) });
  const cards = persistedStore(storage).list();
  assert.deepEqual(cards.map((c) => c.id), ['ok-1']);
  assert.equal(cards[0].text, SAFE);
  assert.deepEqual(sanitizeQuietWisdomCollectionBackupValue({ nope: true }), []);
});

test('throwing or quota-limited storage never throws', () => {
  const throwing = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; },
    removeItem() { throw new Error('SecurityError'); }
  };
  const adapter = createPersistentQuietWisdomCollectionAdapter({ storage: throwing });
  assert.equal(adapter.read(), null);
  assert.equal(adapter.write('[]'), false);
  assert.equal(adapter.clear(), false);
  const store = createQuietWisdomCollectionStore({ storage: adapter });
  assert.deepEqual(store.list(), []);
  assert.equal(store.save({ text: SAFE, confirmed: true }).ok, false);

  const unavailable = createPersistentQuietWisdomCollectionAdapter({ storage: null });
  assert.equal(unavailable.write('[]'), false);
  assert.equal(unavailable.clear(), false);
});

test('missing default browser storage falls back to in-memory for the session', () => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const previous = globalThis.localStorage;
  try {
    if (had) delete globalThis.localStorage;
    const adapter = createPersistentQuietWisdomCollectionAdapter();
    const store = createQuietWisdomCollectionStore({ storage: adapter });
    assert.equal(store.save({ text: SAFE, confirmed: true }).ok, true);
    assert.equal(store.list().length, 1);
    assert.equal(adapter.clear(), true);
    assert.deepEqual(store.list(), []);
  } finally {
    if (had) globalThis.localStorage = previous;
  }
});

test('shared session collection persists to the registered key and clears with local reset', () => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const previous = globalThis.localStorage;
  const storage = memoryStorage({ unrelated: 'keep' });
  try {
    globalThis.localStorage = storage;
    const session = getQuietWisdomSessionStore();
    session.clear();
    assert.equal(saveQuietWisdomSnapshot(undefined, { text: SAFE, aspectRatio: '4:5' }).ok, true);
    const raw = storage.getItem(KEY);
    assert.equal(typeof raw, 'string');
    assert.equal(JSON.parse(raw)[0].text, SAFE);

    // Simulated reload reads the same persisted card through a fresh store.
    assert.equal(persistedStore(storage).list()[0].text, SAFE);
    assert.equal(readQuietWisdomSessionCards().length, 1);

    clearAllFocusTigerLocalState(storage);
    assert.equal(storage.getItem(KEY), null);
    assert.equal(storage.getItem('unrelated'), 'keep');
    assert.deepEqual(readQuietWisdomSessionCards(), []);
    assert.deepEqual(session.list(), []);
  } finally {
    if (had) globalThis.localStorage = previous;
    else delete globalThis.localStorage;
  }
});

test('adapter source stays in core and the guarded directory stays storage-literal free', () => {
  const session = readFileSync(new URL('./quietWisdomCards/quietWisdomCollectionSession.js', import.meta.url), 'utf8');
  assert.doesNotMatch(session, /localStorage|sessionStorage/);
  const adapter = readFileSync(new URL('./quietWisdomCollectionPersistentAdapter.js', import.meta.url), 'utf8');
  assert.doesNotMatch(adapter, /from ['"]\.\.\/ui\//);
});

test('local backup exports and restores saved cards; older backups keep the current collection', async () => {
  const { createPracticeExportPayload, validatePracticeImportPayload, importPracticeSnapshotAtomic } =
    await import('./practiceBackup/practiceBackupLocalIo.js');
  const snapshotModule = await import('./practiceBackup/practiceBackupSnapshot.js');

  const source = memoryStorage();
  assert.equal(persistedStore(source).save({ text: SAFE, confirmed: true }).ok, true);
  const payload = await createPracticeExportPayload(source);
  assert.equal(payload.snapshot.stores[KEY].length, 1);
  assert.equal(payload.snapshot.stores[KEY][0].text, SAFE);

  const validated = validatePracticeImportPayload(payload.json);
  assert.equal(validated.ok, true, validated.ok ? '' : validated.reason);
  const target = memoryStorage();
  assert.equal((await importPracticeSnapshotAtomic(target, validated.snapshot)).ok, true);
  assert.equal(persistedStore(target).list()[0].text, SAFE);

  const cloud = snapshotModule.serializePracticeBackupCloudSnapshot(source);
  assert.equal(Object.prototype.hasOwnProperty.call(cloud.stores, KEY), false);

  // Corrupt collection inside a backup restores as an empty collection.
  const tampered = JSON.parse(payload.json);
  tampered.stores[KEY] = { broken: true };
  const cleaned = validatePracticeImportPayload(JSON.stringify(tampered));
  assert.equal(cleaned.ok, true, cleaned.ok ? '' : cleaned.reason);
  assert.deepEqual(cleaned.snapshot.stores[KEY], []);

  // Backups written before this key existed keep the current local collection.
  for (const dropDeviceSettings of [false, true]) {
    const legacy = JSON.parse(payload.json);
    delete legacy.stores[KEY];
    if (dropDeviceSettings) {
      delete legacy.stores['focus-tiger.quiet-moments.v1'];
      delete legacy.stores['focus-tiger.apple-focus.v1'];
      delete legacy.stores['focus-tiger.reflection-moments.v1'];
      delete legacy.stores['focus-tiger.practice-imprint.v1'];
    }
    const parsed = validatePracticeImportPayload(JSON.stringify(legacy));
    assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.reason);
    const existing = memoryStorage();
    assert.equal(persistedStore(existing).save({ text: SAFE2, confirmed: true }).ok, true);
    const before = existing.getItem(KEY);
    assert.equal((await importPracticeSnapshotAtomic(existing, parsed.snapshot)).ok, true);
    assert.equal(existing.getItem(KEY), before);
    snapshotModule.writePracticeBackupStoresRaw(existing, parsed.snapshot);
    assert.equal(existing.getItem(KEY), before);
  }
});
