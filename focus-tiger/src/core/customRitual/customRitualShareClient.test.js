/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_SHARE_COLLECTION_PATH,
  CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY,
  classifyCustomRitualShareError,
  clearCustomRitualShareRecord,
  createCustomRitualCloudShare,
  getCustomRitualShareRecord,
  revokeCustomRitualCloudShare,
  saveCustomRitualShareRecord
} from './customRitualShareClient.js';

function memoryStorage() {
  /** @type {Record<string, string>} */
  const map = {};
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

function ritual() {
  return {
    id: 'crt_share_me',
    title: 'Share me',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ambientSoundId: 'user-local-track',
    steps: [{ kind: 'bell', role: 'open' }]
  };
}

test('create posts allowlisted JSON and stores share id + editToken', async () => {
  const storage = memoryStorage();
  const result = await createCustomRitualCloudShare({
    ritual: ritual(),
    ritualId: 'crt_share_me',
    storage,
    pageOrigin: 'http://127.0.0.1:5174',
    postJson: async (path, init) => {
      assert.equal(path, CUSTOM_RITUAL_SHARE_COLLECTION_PATH);
      const body = JSON.parse(String(init.body));
      assert.equal(body.kind, 'custom-ritual-share');
      assert.equal(body.ritual.ambientSoundId, null);
      assert.equal(body.ritual.id, undefined);
      return {
        id: 'AbCdefghij',
        editToken: 'tok_secret_1',
        kind: 'custom-ritual-share',
        shareVersion: 1,
        ritual: body.ritual
      };
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.strippedUserAmbient, true);
  assert.equal(
    result.url,
    'http://127.0.0.1:5174/?product=1&practiceShare=AbCdefghij'
  );
  const rec = getCustomRitualShareRecord('crt_share_me', storage);
  assert.equal(rec.shareId, 'AbCdefghij');
  assert.equal(rec.editToken, 'tok_secret_1');
  assert.ok(storage.getItem(CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY)?.includes('tok_secret_1'));
});

test('create maps 429 and network failures for UI copy', async () => {
  const limited = await createCustomRitualCloudShare({
    ritual: ritual(),
    ritualId: 'crt_share_me',
    storage: memoryStorage(),
    postJson: async () => {
      const err = new Error('too many');
      err.status = 429;
      throw err;
    }
  });
  assert.equal(limited.ok, false);
  assert.equal(limited.errorKind, 'rate_limited');

  const net = await createCustomRitualCloudShare({
    ritual: ritual(),
    ritualId: 'crt_share_me',
    storage: memoryStorage(),
    postJson: async () => {
      const err = new Error('timeout');
      err.status = 408;
      throw err;
    }
  });
  assert.equal(net.ok, false);
  assert.equal(net.errorKind, 'network');
});

test('revoke DELETEs with editToken and clears local mapping', async () => {
  const storage = memoryStorage();
  saveCustomRitualShareRecord(
    'crt_share_me',
    { shareId: 'AbCdefghij', editToken: 'tok_secret_1' },
    storage
  );
  let seen = null;
  const result = await revokeCustomRitualCloudShare({
    ritualId: 'crt_share_me',
    storage,
    postJson: async (path, init) => {
      seen = { path, method: init.method, body: JSON.parse(String(init.body)) };
      return { ok: true, deleted: true };
    }
  });
  assert.equal(result.ok, true);
  assert.equal(seen.path, `${CUSTOM_RITUAL_SHARE_COLLECTION_PATH}/AbCdefghij`);
  assert.equal(seen.method, 'DELETE');
  assert.equal(seen.body.editToken, 'tok_secret_1');
  assert.equal(getCustomRitualShareRecord('crt_share_me', storage), null);
});

test('revoke 404 still clears stale local mapping', async () => {
  const storage = memoryStorage();
  saveCustomRitualShareRecord(
    'crt_share_me',
    { shareId: 'goneShare12', editToken: 'tok' },
    storage
  );
  const result = await revokeCustomRitualCloudShare({
    ritualId: 'crt_share_me',
    storage,
    postJson: async () => {
      const err = new Error('Share not found');
      err.status = 404;
      throw err;
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.alreadyGone, true);
  assert.equal(getCustomRitualShareRecord('crt_share_me', storage), null);
});

test('classifyCustomRitualShareError covers token and unconfigured', () => {
  assert.equal(classifyCustomRitualShareError({ status: 403 }), 'token');
  assert.equal(
    classifyCustomRitualShareError(new Error('cloud_api_unconfigured')),
    'unconfigured'
  );
  clearCustomRitualShareRecord('missing', memoryStorage());
});
