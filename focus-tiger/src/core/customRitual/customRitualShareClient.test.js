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
  fetchCustomRitualCloudShare,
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

test('fetchCustomRitualCloudShare GETs by id without a body', async () => {
  let seen = null;
  const result = await fetchCustomRitualCloudShare({
    shareId: 'AbCdefghij',
    getJson: async (path, init) => {
      seen = { path, method: init.method, body: init.body };
      return { kind: 'custom-ritual-share', shareVersion: 1, ritual: { title: 'x' } };
    }
  });
  assert.equal(result.ok, true);
  assert.equal(seen.method, 'GET');
  assert.equal(seen.body, undefined);
  assert.equal(seen.path, `${CUSTOM_RITUAL_SHARE_COLLECTION_PATH}/AbCdefghij`);
});

test('fetchCustomRitualCloudShare GETs same-origin /api when the API base is unset', async () => {
  const origFetch = globalThis.fetch;
  let seen = null;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), method: init?.method, body: init?.body };
    return {
      ok: true,
      json: async () => ({
        kind: 'custom-ritual-share',
        shareVersion: 1,
        ritual: { title: 'x' }
      })
    };
  };
  try {
    const result = await fetchCustomRitualCloudShare({ shareId: 'AbCdefghij12' });
    assert.equal(result.ok, true);
    assert.equal(seen.url, '/api/custom-ritual-shares/AbCdefghij12');
    assert.equal(seen.method, 'GET');
    assert.equal(seen.body, undefined);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('fetchCustomRitualCloudShare rejects short ids and maps 404', async () => {
  const invalid = await fetchCustomRitualCloudShare({
    shareId: 'short',
    getJson: async () => {
      throw new Error('should not fetch');
    }
  });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errorKind, 'invalid');

  const missing = await fetchCustomRitualCloudShare({
    shareId: 'AbCdefghij',
    getJson: async () => {
      const err = new Error('Share not found');
      err.status = 404;
      throw err;
    }
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.errorKind, 'not_found');
});

test('fetchCustomRitualCloudShare treats non-object 200 JSON as invalid', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => null
  });
  try {
    const result = await fetchCustomRitualCloudShare({ shareId: 'AbCdefghij12' });
    assert.equal(result.ok, false);
    assert.equal(result.errorKind, 'invalid');
  } finally {
    globalThis.fetch = origFetch;
  }
});


// #30 K1: external share links never use the packaged app's focus-tiger:// origin.
test('#30 K1: packaged Electron / focus-tiger: / file: origins yield https://twinsology.com/share.html', async () => {
  const { buildExternalPracticeShareUrl, isNonWebShareOrigin } = await import('./customRitualShareClient.js');
  for (const origin of ['focus-tiger://app', 'FOCUS-TIGER://app', 'file://', 'null']) {
    assert.equal(isNonWebShareOrigin(origin), true, origin);
    const url = buildExternalPracticeShareUrl('AbCdefghij', origin);
    assert.equal(url, 'https://twinsology.com/share.html?practiceShare=AbCdefghij');
    assert.ok(!url.includes('focus-tiger://'));
  }
  assert.equal(
    buildExternalPracticeShareUrl('AbCdefghij', 'http://127.0.0.1:5174'),
    'http://127.0.0.1:5174/?product=1&practiceShare=AbCdefghij'
  );
});

test('#30 K1: createCustomRitualCloudShare returns the public https link in the packaged app', async () => {
  const storage = memoryStorage();
  const result = await createCustomRitualCloudShare({
    ritual: ritual(),
    ritualId: 'crt_share_me',
    storage,
    pageOrigin: 'focus-tiger://app',
    postJson: async (_path, init) => {
      const body = JSON.parse(String(init.body));
      return { id: 'AbCdefghij', editToken: 'tok_secret_1', kind: 'custom-ritual-share', shareVersion: 1, ritual: body.ritual };
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.url, 'https://twinsology.com/share.html?practiceShare=AbCdefghij');
});
