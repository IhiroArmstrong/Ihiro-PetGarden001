/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard: desktop Guided Meditation download + IPC boundaries.
 * Offline only: fetch is always a local mock, files live in /tmp and are
 * removed after each test.
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

import {
  GUIDED_MEDITATION_CACHE_PATH_INVALID,
  ensureGuidedMeditationCached,
  guidedMeditationCacheDestPath,
  removeGuidedMeditationCacheEntry
} from './guidedMeditationDownload.js';
import {
  isAllowedGuidedMeditationDownloadUrl,
  registerGuidedMeditationIpc,
  stableGuidedMeditationDetail
} from './guidedMeditationIpc.js';

const tmpDirs = [];

afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
  }
});

function makeUserData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-gm-edge-'));
  tmpDirs.push(dir);
  return dir;
}

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const BODY = Buffer.from('guided-meditation-edge-fixture');

function response(chunks, { status = 200, len = null, failAt = null } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) =>
        String(name).toLowerCase() === 'content-length' && len != null ? String(len) : null
    },
    body: {
      getReader() {
        let i = 0;
        return {
          async read() {
            if (failAt != null && i === failAt) throw new Error('ECONNRESET mid-stream');
            if (i >= chunks.length) return { done: true, value: undefined };
            return { done: false, value: chunks[i++] };
          },
          async cancel() {}
        };
      }
    }
  };
}

/** Server that ignores Range (always answers 200 with the full body). */
function noRangeServer(state) {
  const calls = [];
  const fetch = async (_url, init = {}) => {
    const method = init.method || 'GET';
    calls.push(method + ' ' + (init.headers?.range || '-'));
    if (method === 'HEAD') return response([], { len: BODY.length });
    if (state.broken) {
      return response([BODY.subarray(0, 4), BODY.subarray(4)], {
        len: BODY.length,
        failAt: 1
      });
    }
    return response([BODY], { len: BODY.length });
  };
  return { fetch, calls };
}

function baseOpts(userDataDir, fetch, extra = {}) {
  return {
    userDataDir,
    lessonId: 'concepts-habits-intro',
    objectHash: 'edgehash',
    kind: 'audio',
    url: 'https://media.twinsology.com/v1/a.m4a',
    expectedSha256: sha(BODY),
    expectedBytes: BODY.length,
    fetch,
    ...extra
  };
}

function ipcHandlers(userDataDir) {
  const handlers = new Map();
  registerGuidedMeditationIpc(
    { handle: (channel, fn) => handlers.set(channel, fn) },
    { getUserDataDir: () => userDataDir }
  );
  return handlers;
}

describe('guided meditation download edge guard', () => {
  it('recovers on the next attempt after a mid-stream break on a server that ignores Range', async () => {
    const dir = makeUserData();
    const state = { broken: true };
    const { fetch } = noRangeServer(state);
    await assert.rejects(ensureGuidedMeditationCached(baseOpts(dir, fetch)));
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    assert.equal(fs.existsSync(dest + '.part'), true, 'partial kept for resume');

    state.broken = false;
    const retry = await ensureGuidedMeditationCached(baseOpts(dir, fetch));
    assert.equal(retry.fromCache, false);
    assert.equal(fs.readFileSync(dest, 'utf8'), BODY.toString());
    assert.equal(fs.existsSync(dest + '.part'), false);
  });

  it('recovers when the leftover .part path is a directory', async () => {
    const dir = makeUserData();
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    fs.mkdirSync(dest + '.part', { recursive: true });
    const { fetch } = noRangeServer({ broken: false });
    const result = await ensureGuidedMeditationCached(baseOpts(dir, fetch));
    assert.equal(fs.readFileSync(result.path, 'utf8'), BODY.toString());
  });

  it('recovers when the cached dest path is a directory instead of a file', async () => {
    const dir = makeUserData();
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'video');
    fs.mkdirSync(dest, { recursive: true });
    const { fetch } = noRangeServer({ broken: false });
    const result = await ensureGuidedMeditationCached(baseOpts(dir, fetch, { kind: 'video' }));
    assert.equal(fs.statSync(result.path).isFile(), true);
    assert.equal(fs.readFileSync(result.path, 'utf8'), BODY.toString());
  });

  it('re-downloads a cached file whose sha256 no longer matches', async () => {
    const dir = makeUserData();
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, 'corrupted-bytes');
    let gets = 0;
    const { fetch } = noRangeServer({ broken: false });
    const counting = async (u, init) => {
      if ((init?.method || 'GET') !== 'HEAD') gets += 1;
      return fetch(u, init);
    };
    const result = await ensureGuidedMeditationCached(baseOpts(dir, counting));
    assert.equal(result.fromCache, false);
    assert.equal(gets, 1);
    assert.equal(fs.readFileSync(dest, 'utf8'), BODY.toString());
  });

  it('rejects a download whose bytes fail sha256 and leaves no dest or .part behind', async () => {
    const dir = makeUserData();
    const { fetch } = noRangeServer({ broken: false });
    await assert.rejects(
      ensureGuidedMeditationCached(baseOpts(dir, fetch, { expectedSha256: '0'.repeat(64) })),
      /guided_meditation_sha256_mismatch/
    );
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(dest + '.part'), false);
    const ok = await ensureGuidedMeditationCached(baseOpts(dir, fetch));
    assert.equal(fs.readFileSync(ok.path, 'utf8'), BODY.toString());
  });

  it('single-flights concurrent requests for the same lesson rendition', async () => {
    const dir = makeUserData();
    let gets = 0;
    const fetch = async (_u, init = {}) => {
      if ((init.method || 'GET') === 'HEAD') return response([], { len: BODY.length });
      gets += 1;
      await new Promise((r) => setTimeout(r, 15));
      return response([BODY], { len: BODY.length });
    };
    const results = await Promise.all([
      ensureGuidedMeditationCached(baseOpts(dir, fetch)),
      ensureGuidedMeditationCached(baseOpts(dir, fetch)),
      ensureGuidedMeditationCached(baseOpts(dir, fetch))
    ]);
    assert.equal(gets, 1);
    assert.equal(new Set(results.map((r) => r.path)).size, 1);
    const again = await ensureGuidedMeditationCached(baseOpts(dir, fetch));
    assert.equal(again.fromCache, true);
    assert.equal(gets, 1);
  });

  it('clears inflight after a failure so a later request is not stuck on the rejected promise', async () => {
    const dir = makeUserData();
    const { fetch } = noRangeServer({ broken: false });
    await assert.rejects(
      ensureGuidedMeditationCached(baseOpts(dir, fetch, { expectedSha256: 'f'.repeat(64) }))
    );
    const ok = await ensureGuidedMeditationCached(baseOpts(dir, fetch));
    assert.equal(fs.readFileSync(ok.path, 'utf8'), BODY.toString());
  });

  it('rejects traversal segments containing NUL, separators or dot segments before any fetch', async () => {
    const dir = makeUserData();
    let calls = 0;
    const fetch = async () => {
      calls += 1;
      return response([BODY], { len: BODY.length });
    };
    for (const bad of ['..', 'a/../b', 'a\\b', 'x\u0000', '/etc', '.']) {
      await assert.rejects(
        ensureGuidedMeditationCached(baseOpts(dir, fetch, { lessonId: bad })),
        new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
      );
      await assert.rejects(
        ensureGuidedMeditationCached(baseOpts(dir, fetch, { objectHash: bad })),
        new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
      );
    }
    assert.equal(calls, 0);
  });

  it('remove deletes dest, .part and meta for the entry only', () => {
    const dir = makeUserData();
    const dest = guidedMeditationCacheDestPath(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, BODY);
    fs.writeFileSync(dest + '.part', 'p');
    fs.writeFileSync(dest + '.meta.json', '{}');
    const other = guidedMeditationCacheDestPath(dir, 'other-lesson', 'edgehash', 'audio');
    fs.mkdirSync(path.dirname(other), { recursive: true });
    fs.writeFileSync(other, BODY);
    removeGuidedMeditationCacheEntry(dir, 'concepts-habits-intro', 'edgehash', 'audio');
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(dest + '.part'), false);
    assert.equal(fs.existsSync(dest + '.meta.json'), false);
    assert.equal(fs.existsSync(other), true);
  });
});

describe('guided meditation IPC edge guard', () => {
  const event = { sender: { send() {} } };

  it('allows only https media.twinsology.com without credentials or custom ports', () => {
    assert.equal(isAllowedGuidedMeditationDownloadUrl('https://media.twinsology.com/a.m4a'), true);
    assert.equal(isAllowedGuidedMeditationDownloadUrl('https://MEDIA.twinsology.com/a.m4a'), true);
    for (const bad of [
      null,
      undefined,
      42,
      {},
      '',
      '   ',
      'not a url',
      'http://media.twinsology.com/a.m4a',
      'file:///etc/passwd',
      'https://media.twinsology.com.evil.test/a.m4a',
      'https://evil.test/media.twinsology.com/a.m4a',
      'https://media.twinsology.com:8443/a.m4a',
      'https://user:pw@media.twinsology.com/a.m4a',
      'https://127.0.0.1/a.m4a'
    ]) {
      assert.equal(isAllowedGuidedMeditationDownloadUrl(bad), false, String(bad));
    }
  });

  it('returns stable invalid codes for null, primitive and array payloads', async () => {
    const handlers = ipcHandlers(makeUserData());
    const fetchH = handlers.get('desktop:guided-meditation-fetch');
    const removeH = handlers.get('desktop:guided-meditation-cache-remove');
    for (const payload of [null, undefined, 'str', 7, [], true]) {
      assert.deepEqual(await fetchH(event, payload), {
        ok: false,
        detail: 'guided_meditation_fetch_invalid'
      });
      assert.deepEqual(await removeH(event, payload), {
        ok: false,
        detail: 'guided_meditation_remove_invalid'
      });
    }
  });

  it('blocks non-allowlisted URLs before touching the network or disk', async () => {
    const dir = makeUserData();
    const handlers = ipcHandlers(dir);
    const result = await handlers.get('desktop:guided-meditation-fetch')(event, {
      lessonId: 'concepts-habits-intro',
      objectHash: 'edgehash',
      kind: 'audio',
      url: 'https://evil.test/a.m4a'
    });
    assert.deepEqual(result, { ok: false, detail: 'guided_meditation_url_blocked' });
    assert.equal(fs.existsSync(path.join(dir, 'guided-meditation')), false);
  });

  it('reports traversal segments with the stable path code on fetch and remove', async () => {
    const handlers = ipcHandlers(makeUserData());
    for (const bad of ['..', '../x', 'a\u0000b']) {
      assert.deepEqual(
        await handlers.get('desktop:guided-meditation-fetch')(event, {
          lessonId: bad,
          objectHash: 'edgehash',
          url: 'https://media.twinsology.com/a.m4a'
        }),
        { ok: false, detail: GUIDED_MEDITATION_CACHE_PATH_INVALID }
      );
      assert.deepEqual(
        await handlers.get('desktop:guided-meditation-cache-remove')(event, {
          lessonId: 'ok',
          objectHash: bad
        }),
        { ok: false, detail: GUIDED_MEDITATION_CACHE_PATH_INVALID }
      );
    }
  });

  it('never forwards raw exception text, paths or stacks as detail', () => {
    assert.equal(
      stableGuidedMeditationDetail(new Error('guided_meditation_sha256_mismatch'), 'fallback_code'),
      'guided_meditation_sha256_mismatch'
    );
    for (const err of [
      new Error('EISDIR: illegal operation on a directory, read'),
      new Error('ENOENT: no such file or directory, open /Users/me/Library/x'),
      Object.assign(new Error('fetch failed'), { stack: 'Error: fetch failed\n    at ...' }),
      new Error('HTTP 500 Internal Server Error'),
      'string error',
      null
    ]) {
      assert.equal(stableGuidedMeditationDetail(err, 'guided_meditation_fetch_failed'), 'guided_meditation_fetch_failed');
    }
  });

});
