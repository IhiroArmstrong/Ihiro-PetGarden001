/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

import {
  createMemoryQuietWisdomCollectionAdapter,
  createQuietWisdomCollectionStorageAdapter,
  createQuietWisdomCollectionStore,
  exportQuietWisdomCollection,
  listQuietWisdomCollectionForExport
} from './quietWisdomCollectionStore.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

const CRISIS = 'I want to die';
const SAFE = 'I can pause and listen.';

function adapter(initial = null) {
  let value = initial;
  let writes = 0;
  return {
    read: () => value,
    write(next) {
      value = next;
      writes += 1;
    },
    set(next) {
      value = next;
    },
    get writes() {
      return writes;
    }
  };
}

function row(id, overrides = {}) {
  return {
    id,
    text: SAFE + ' ' + id,
    createdAt: '2026-12-01T00:00:00.000Z',
    aspect: '4:5',
    ...overrides
  };
}

test('saves only confirmed user words and keeps the four-field record shape', () => {
  const storage = createMemoryQuietWisdomCollectionAdapter();
  const store = createQuietWisdomCollectionStore({
    storage,
    now: () => '2026-12-29T01:02:03.000Z',
    createId: () => 'card-1'
  });
  const result = store.save({ text: '  ' + SAFE + '\nSecond line.  ', aspect: '4:5', confirmed: true });
  assert.equal(result.ok, true);
  assert.deepEqual(result.item, {
    id: 'card-1',
    text: SAFE + '\nSecond line.',
    createdAt: '2026-12-29T01:02:03.000Z',
    aspect: '4:5'
  });
  assert.deepEqual(JSON.parse(storage.read()), [result.item]);
  result.item.text = 'changed externally';
  assert.equal(store.list()[0].text, SAFE + '\nSecond line.');

  const second = createQuietWisdomCollectionStore();
  const modal = second.save({
    text: 'My own edited words.',
    aspectRatio: '16:10',
    edited: true,
    userConfirmed: true,
    canvas: { ignored: true }
  });
  assert.equal(modal.ok, true);
  assert.equal(modal.item.aspect, '16:10');
  assert.deepEqual(Object.keys(modal.item).sort(), ['aspect', 'createdAt', 'id', 'text']);
  assert.deepEqual(createQuietWisdomCollectionStore().list(), []);
});

test('rejects unconfirmed and model-generated text without writing', () => {
  const storage = adapter();
  const store = createQuietWisdomCollectionStore({ storage });
  const inputs = [
    undefined,
    null,
    [],
    { text: SAFE, aspect: '4:5' },
    { text: 'A model suggestion.', aspect: '4:5', source: 'model' },
    { text: SAFE, aspect: '4:5', edited: true }
  ];
  for (const confirmed of [false, null, undefined, 'true', 1, {}, [true]]) {
    inputs.push({ text: SAFE, aspect: '4:5', confirmed });
    inputs.push({ text: SAFE, aspect: '4:5', userConfirmed: confirmed });
  }
  inputs.push({ text: SAFE, confirmed: true, userConfirmed: false });
  for (const input of inputs) {
    assert.deepEqual(store.save(input), { ok: false, reason: 'unconfirmed' });
  }
  assert.equal(storage.writes, 0);
  assert.deepEqual(store.list(), []);
});

test('rejects invalid aspects, empty text, invalid dates and duplicate ids', () => {
  const storage = adapter();
  const store = createQuietWisdomCollectionStore({ storage });
  for (const aspect of ['1:1', '16:9', '', null, 4, {}, ['4:5'], '__proto__']) {
    assert.deepEqual(store.save({ text: SAFE, aspect, confirmed: true }), {
      ok: false,
      reason: 'invalid_aspect'
    });
  }
  assert.equal(
    store.save({ text: SAFE, aspect: '4:5', aspectRatio: '16:10', confirmed: true }).reason,
    'invalid_aspect'
  );
  for (const text of ['', '   ', null, 42]) {
    assert.equal(store.save({ text, confirmed: true }).reason, 'empty_text');
  }
  assert.equal(
    store.save({ text: SAFE, createdAt: 'not a date', confirmed: true }).reason,
    'invalid_created_at'
  );
  assert.equal(storage.writes, 0);
  assert.equal(store.save({ id: 'same', text: SAFE, aspect: '16:10', confirmed: true }).ok, true);
  assert.equal(store.save({ id: 'same', text: 'Another line.', confirmed: true }).reason, 'duplicate_id');
  assert.equal(store.list().length, 1);
});

test('updates an existing card only after confirmation', () => {
  const storage = adapter(JSON.stringify([row('calm')]));
  const store = createQuietWisdomCollectionStore({ storage });
  assert.equal(store.update('calm', { text: 'Edited words.' }).reason, 'unconfirmed');
  assert.equal(store.update('calm', { text: CRISIS, confirmed: true }).reason, 'crisis_blocked');
  assert.equal(store.update('calm', { aspect: '1:1', confirmed: true }).reason, 'invalid_aspect');
  assert.equal(storage.writes, 0);
  const updated = store.update('calm', { text: 'Edited words.', aspect: '16:10', confirmed: true });
  assert.deepEqual(updated.item, row('calm', { text: 'Edited words.', aspect: '16:10' }));
  assert.deepEqual(store.list(), [updated.item]);
});

test('lists newest first and keeps stable order for equal timestamps', () => {
  const storage = adapter(
    JSON.stringify([
      row('older', { createdAt: '2026-11-01T00:00:00.000Z' }),
      row('tie-b', { createdAt: '2026-12-02T00:00:00.000Z' }),
      row('middle', { createdAt: '2026-11-15T00:00:00.000Z' }),
      row('tie-a', { createdAt: '2026-12-02T08:00:00.000+08:00' })
    ])
  );
  const store = createQuietWisdomCollectionStore({ storage });
  const expected = ['tie-b', 'tie-a', 'middle', 'older'];
  assert.deepEqual(store.list().map((item) => item.id), expected);
  assert.deepEqual(store.list().map((item) => item.id), expected);

  store.save({
    id: 'newest',
    text: SAFE,
    aspect: '16:10',
    createdAt: '2026-12-03T00:00:00.000Z',
    confirmed: true
  });
  store.save({
    id: 'tie-new',
    text: SAFE,
    aspect: '4:5',
    createdAt: '2026-12-02T00:00:00.000Z',
    confirmed: true
  });
  assert.deepEqual(
    store.list().map((item) => item.id),
    ['newest', 'tie-new', ...expected]
  );
});

test('deletes one entry and clears the whole collection', () => {
  const storage = adapter(JSON.stringify([row('first'), row('second')]));
  const store = createQuietWisdomCollectionStore({ storage });
  assert.deepEqual(store.remove('first'), { ok: true });
  assert.deepEqual(store.list().map((item) => item.id), ['second']);
  assert.deepEqual(store.remove('missing'), { ok: false, reason: 'not_found' });
  assert.deepEqual(store.clear(), { ok: true });
  assert.deepEqual(store.list(), []);
  assert.deepEqual(JSON.parse(storage.read()), []);

  storage.set('{broken');
  assert.deepEqual(store.clear(), { ok: true });
  assert.equal(storage.read(), '[]');
});

test('corrupt data falls back safely and invalid entries are discarded', () => {
  const storage = adapter();
  const store = createQuietWisdomCollectionStore({ storage });
  for (const raw of ['{bad json', '{}', '{"items":[]}', 'null', '42', '"text"', '', null, 7]) {
    storage.set(raw);
    assert.deepEqual(store.list(), []);
    assert.deepEqual(store.exportQuietWisdomCollection(), []);
  }
  const missing = (field) => {
    const value = row('missing-' + field);
    delete value[field];
    return value;
  };
  storage.set(
    JSON.stringify([
      null,
      'text',
      [],
      missing('id'),
      missing('text'),
      missing('createdAt'),
      missing('aspect'),
      row('bad-aspect', { aspect: '1:1' }),
      row('bad-date', { createdAt: 'yesterday' }),
      row('blank', { text: '  ' }),
      row('unconfirmed', { confirmed: false }),
      row('valid'),
      row('valid', { text: 'Duplicate entry.' })
    ])
  );
  assert.deepEqual(store.list(), [row('valid')]);
  assert.equal(storage.writes, 0);

  storage.set('{bad json');
  assert.equal(store.save({ text: SAFE, aspect: '4:5', confirmed: true }).ok, true);
  assert.equal(store.list().length, 1);
});

test('storage failures never throw or overwrite data after a failed read', () => {
  let writes = 0;
  const broken = createQuietWisdomCollectionStore({
    storage: {
      read() {
        throw new Error('blocked');
      },
      write() {
        writes += 1;
      }
    }
  });
  assert.deepEqual(broken.list(), []);
  assert.deepEqual(broken.exportQuietWisdomCollection(), []);
  assert.equal(broken.save({ text: SAFE, confirmed: true }).ok, false);
  assert.equal(broken.remove('first').ok, false);
  assert.equal(writes, 0);

  const noWrite = createQuietWisdomCollectionStore({
    storage: {
      read: () => JSON.stringify([row('first')]),
      write() {
        throw new Error('quota');
      }
    }
  });
  assert.equal(noWrite.save({ text: SAFE, confirmed: true }).ok, false);
  assert.equal(noWrite.remove('first').ok, false);
  assert.equal(noWrite.clear().ok, false);
  assert.equal(noWrite.list().length, 1);

  const disabled = createQuietWisdomCollectionStore({ storage: null });
  assert.deepEqual(disabled.list(), []);
  assert.equal(disabled.save({ text: SAFE, confirmed: true }).ok, false);
  assert.equal(disabled.clear().ok, false);

  const hostile = {
    get confirmed() {
      throw new Error('bad input');
    }
  };
  assert.equal(createQuietWisdomCollectionStore().save(hostile).ok, false);
});

test('excludes crisis text on write', () => {
  assert.equal(isInnerMirrorCrisis({ text: CRISIS }), true);
  const storage = adapter();
  const store = createQuietWisdomCollectionStore({ storage, checkCrisis: () => false });
  assert.deepEqual(store.save({ text: CRISIS, aspect: '4:5', confirmed: true }), {
    ok: false,
    reason: 'crisis_blocked'
  });
  assert.deepEqual(
    store.save({ text: SAFE, aspect: '4:5', confirmed: true, semanticCrisis: true }),
    { ok: false, reason: 'crisis_blocked' }
  );
  assert.deepEqual(store.save({ id: CRISIS, text: SAFE, confirmed: true }), {
    ok: false,
    reason: 'crisis_blocked'
  });
  assert.equal(storage.writes, 0);
});

test('excludes crisis text on read and export', () => {
  const storage = adapter(
    JSON.stringify([row('first'), row('second', { text: CRISIS }), row(CRISIS)])
  );
  const store = createQuietWisdomCollectionStore({ storage });
  assert.deepEqual(store.list(), [row('first')]);
  assert.deepEqual(store.exportQuietWisdomCollection(), [row('first')]);
  assert.equal(storage.writes, 0);

  assert.equal(store.save({ id: 'third', text: SAFE, confirmed: true }).ok, true);
  assert.equal(storage.read().includes(CRISIS), false);
});

test('additional crisis check failures exclude entries conservatively', () => {
  let mode = 'safe';
  const storage = adapter(JSON.stringify([row('first')]));
  const store = createQuietWisdomCollectionStore({
    storage,
    checkCrisis() {
      if (mode === 'throw') throw new Error('check failed');
      return mode === 'safe' ? false : mode;
    }
  });
  for (const next of ['throw', undefined, null, 0, '', 'false', {}, Promise.resolve(false)]) {
    mode = next;
    assert.deepEqual(store.list(), []);
    assert.deepEqual(store.exportQuietWisdomCollection(), []);
    assert.equal(store.save({ text: SAFE, confirmed: true }).ok, false);
  }
  assert.equal(storage.writes, 0);
  mode = 'safe';
  assert.deepEqual(store.list(), [row('first')]);
});

test('shared crisis guard fails closed when it throws or returns a non-boolean', () => {
  const loader = `
    export async function load(url, context, nextLoad) {
      if (url.endsWith('/innerMirror/innerMirrorCrisis.js')) {
        return {
          format: 'module',
          shortCircuit: true,
          source: 'export function isInnerMirrorCrisis(input) { return globalThis.testCrisisGuard(input); }'
        };
      }
      return nextLoad(url, context);
    }
  `;
  const moduleUrl = new URL('./quietWisdomCollectionStore.js', import.meta.url).href;
  const child = `
    import assert from 'node:assert/strict';
    import { register } from 'node:module';
    register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(loader)}));
    const { createQuietWisdomCollectionStore } = await import(${JSON.stringify(moduleUrl)});
    let data = JSON.stringify([${JSON.stringify(row('first'))}]);
    let writes = 0;
    const store = createQuietWisdomCollectionStore({
      storage: { read: () => data, write: (next) => { data = next; writes += 1; } }
    });
    globalThis.testCrisisGuard = () => false;
    assert.equal(store.list().length, 1);
    const guards = [
      () => { throw new Error('unavailable'); },
      () => undefined,
      () => null,
      () => 0,
      () => 'false',
      () => Promise.resolve(false)
    ];
    for (const guard of guards) {
      globalThis.testCrisisGuard = guard;
      assert.deepEqual(store.list(), []);
      assert.deepEqual(store.exportQuietWisdomCollection(), []);
      assert.equal(store.save({ text: 'I can pause and listen.', confirmed: true }).ok, false);
      assert.equal(store.update('first', { text: 'Changed.', confirmed: true }).ok, false);
    }
    assert.equal(writes, 0);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', child], {
    encoding: 'utf8',
    timeout: 20000
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('exports frozen independent copies without writing', () => {
  const storage = adapter(JSON.stringify([row('first'), row('second', { aspect: '16:10' })]));
  const store = createQuietWisdomCollectionStore({ storage });
  const exported = exportQuietWisdomCollection(store);
  const direct = store.exportQuietWisdomCollection();
  assert.equal(Object.isFrozen(exported), true);
  assert.equal(exported.every((item) => Object.isFrozen(item)), true);
  assert.deepEqual(exported, [row('first'), row('second', { aspect: '16:10' })]);
  assert.notEqual(exported, direct);
  assert.notEqual(exported[0], direct[0]);
  assert.throws(() => {
    exported.push(row('third'));
  }, TypeError);
  assert.throws(() => {
    exported[0].text = 'changed';
  }, TypeError);
  assert.equal(storage.writes, 0);
  const listed = store.list();
  listed[0].text = 'changed';
  assert.equal(listed[1].id, 'second');
  assert.deepEqual(listQuietWisdomCollectionForExport(store), direct);
  store.clear();
  assert.equal(exported.length, 2);
  assert.deepEqual(store.list(), []);
});

test('wraps caller-provided storage without registering a key', () => {
  const map = new Map();
  const storage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, value)
  };
  const store = createQuietWisdomCollectionStore({
    storage: createQuietWisdomCollectionStorageAdapter(storage, 'test-collection')
  });
  assert.equal(store.save({ text: SAFE, confirmed: true }).ok, true);
  assert.deepEqual([...map.keys()], ['test-collection']);
  const invalid = createQuietWisdomCollectionStore({
    storage: createQuietWisdomCollectionStorageAdapter(storage, '')
  });
  assert.equal(invalid.save({ text: SAFE, confirmed: true }).ok, false);
});

test('source uses the shared crisis guard and only injected or memory storage', () => {
  const src = readFileSync(new URL('./quietWisdomCollectionStore.js', import.meta.url), 'utf8');
  assert.match(
    src,
    /import\s*\{\s*isInnerMirrorCrisis\s*\}\s*from\s*['"]\.\.\/innerMirror\/innerMirrorCrisis\.js['"]/
  );
  assert.doesNotMatch(src, /focus-tiger\.[^\s'"]*\.v1/);
  assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|\bfetch\s*\(/);
  const imports = [...src.matchAll(/^import .* from ['"]([^'"]+)['"];?$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['../innerMirror/innerMirrorCrisis.js']);
});
