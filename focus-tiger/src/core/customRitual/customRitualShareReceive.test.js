/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { CUSTOM_RITUAL_REJECT } from './customRitualSchema.js';
import { CUSTOM_RITUAL_STORAGE_KEY, readCustomRitualLibrary } from './customRitualStore.js';
import {
  isCustomRitualShareId,
  loadCustomRitualSharePreview,
  parseCustomRitualShareInput,
  saveCustomRitualShareToLibrary
} from './customRitualShareReceive.js';

function memoryStorage(seed = {}) {
  /** @type {Record<string, string>} */
  const map = { ...seed };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null),
    setItem: (key, value) => {
      map[key] = String(value);
    },
    removeItem: (key) => {
      delete map[key];
    }
  };
}

function shareJson(overrides = {}) {
  const { ritual: ritualOverrides, ...rest } = overrides;
  return {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'Evening close',
      locale: 'en',
      ambientSoundId: 'rain',
      steps: [{ kind: 'bell', role: 'open' }],
      ...(ritualOverrides || {})
    },
    ...rest
  };
}

test('parseCustomRitualShareInput accepts https, desktop scheme, and bare code', () => {
  assert.equal(isCustomRitualShareId('AbCdefghij'), true);
  assert.equal(isCustomRitualShareId('short'), false);
  assert.deepEqual(
    parseCustomRitualShareInput('http://127.0.0.1:5174/?product=1&practiceShare=AbCdefghij'),
    { ok: true, shareId: 'AbCdefghij' }
  );
  assert.deepEqual(
    parseCustomRitualShareInput('focus-tiger://app/?practiceShare=AbCdefghij'),
    { ok: true, shareId: 'AbCdefghij' }
  );
  assert.deepEqual(parseCustomRitualShareInput('AbCdefghij'), {
    ok: true,
    shareId: 'AbCdefghij'
  });
  assert.equal(parseCustomRitualShareInput('nope').ok, false);
  assert.equal(parseCustomRitualShareInput('?start=sit&min=5').ok, false);
});

test('loadCustomRitualSharePreview GETs then validates without writing the library', async () => {
  const storage = memoryStorage();
  let seen = null;
  const result = await loadCustomRitualSharePreview({
    rawInput: 'https://example.test/?product=1&practiceShare=AbCdefghij',
    getJson: async (path, init) => {
      seen = { path, method: init?.method, body: init?.body };
      return shareJson();
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.payload.ritual.title, 'Evening close');
  assert.equal(seen.method, 'GET');
  assert.equal(seen.body, undefined);
  assert.match(seen.path, /\/api\/custom-ritual-shares\/AbCdefghij$/);
  assert.equal(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY), null);
});

test('load maps 404 / 429 and rejects recipe-shaped JSON without writing', async () => {
  const notFound = await loadCustomRitualSharePreview({
    shareId: 'AbCdefghij',
    getJson: async () => {
      const err = new Error('Share not found');
      err.status = 404;
      throw err;
    }
  });
  assert.equal(notFound.ok, false);
  assert.equal(notFound.errorKind, 'not_found');

  const limited = await loadCustomRitualSharePreview({
    shareId: 'AbCdefghij',
    getJson: async () => {
      const err = new Error('too many');
      err.status = 429;
      throw err;
    }
  });
  assert.equal(limited.ok, false);
  assert.equal(limited.errorKind, 'rate_limited');

  const recipe = await loadCustomRitualSharePreview({
    shareId: 'AbCdefghij',
    getJson: async () => ({ moments: { sit: {} } })
  });
  assert.equal(recipe.ok, false);
  assert.equal(recipe.errorKind, 'invalid');
});

test('saveCustomRitualShareToLibrary inserts a new user row and never overwrites', () => {
  const storage = memoryStorage();
  const first = saveCustomRitualShareToLibrary(shareJson(), storage);
  assert.equal(first.ok, true);
  assert.equal(first.ritual.origin, 'user');
  const id = first.ritual.id;
  const second = saveCustomRitualShareToLibrary(
    shareJson({ ritual: { title: 'Second save' } }),
    storage
  );
  assert.equal(second.ok, true);
  assert.notEqual(second.ritual.id, id);
  const library = readCustomRitualLibrary(storage);
  assert.equal(library.rituals.length, 2);
  assert.equal(library.rituals[0].title, 'Evening close');
  assert.equal(library.rituals[1].title, 'Second save');
});

test('library-full save fails with LIBRARY_LIMIT and does not add a row', () => {
  const storage = memoryStorage();
  for (let i = 0; i < 50; i += 1) {
    const row = saveCustomRitualShareToLibrary(
      shareJson({ ritual: { title: `Fill ${i}` } }),
      storage
    );
    assert.equal(row.ok, true);
  }
  const blocked = saveCustomRitualShareToLibrary(shareJson(), storage);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT);
  assert.equal(readCustomRitualLibrary(storage).rituals.length, 50);
});
