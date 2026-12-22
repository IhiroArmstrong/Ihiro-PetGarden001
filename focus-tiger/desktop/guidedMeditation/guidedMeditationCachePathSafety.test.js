/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guided Meditation desktop cache: renderer-supplied lessonId / objectHash
 * must never escape userData/guided-meditation/ (path traversal hardening).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  GUIDED_MEDITATION_CACHE_PATH_INVALID,
  ensureGuidedMeditationCached,
  guidedMeditationCacheDestPath,
  isSafeGuidedMeditationCacheSegment,
  removeGuidedMeditationCacheEntry
} from './guidedMeditationDownload.js';
import { registerGuidedMeditationIpc } from './guidedMeditationIpc.js';

const BAD_SEGMENTS = [
  '..',
  '.',
  '../..',
  'a/../../b',
  'a/b',
  '..\\..',
  'a\\b',
  'a\u0000b',
  '/abs',
  '.hidden',
  'a..b',
  '',
  ' x'
];

function makeUserData() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-gm-traversal-'));
  const userDataDir = path.join(root, 'userData');
  fs.mkdirSync(userDataDir);
  return { root, userDataDir };
}

function fetchMock(body) {
  return async () => ({
    ok: true,
    status: 200,
    headers: {
      get: (name) =>
        String(name).toLowerCase() === 'content-length' ? String(body.length) : null
    },
    body: {
      getReader: () => {
        let done = false;
        return {
          read: async () => {
            if (done) return { done: true, value: undefined };
            done = true;
            return { done: false, value: body };
          }
        };
      }
    }
  });
}

describe('guided meditation cache path safety', () => {
  it('accepts catalog lesson ids and hex / filename-stem hashes', () => {
    for (const ok of [
      'concepts-habits-intro',
      'what-is-zen-ancient-wisdom',
      'b49bcf602716c10248d9cb3055b6574175a60d9835f51504befaded2a6533c5d',
      'testhash',
      'v1.2_hash'
    ]) {
      assert.equal(isSafeGuidedMeditationCacheSegment(ok), true, ok);
    }
    const { userDataDir } = makeUserData();
    const dest = guidedMeditationCacheDestPath(
      userDataDir,
      'concepts-habits-intro',
      'testhash',
      'audio'
    );
    assert.equal(
      dest,
      path.join(
        userDataDir,
        'guided-meditation',
        'concepts-habits-intro',
        'testhash',
        'delivery.m4a'
      )
    );
  });

  it('rejects traversal / separator / NUL segments in lessonId or objectHash', () => {
    const { userDataDir } = makeUserData();
    for (const bad of BAD_SEGMENTS) {
      assert.equal(isSafeGuidedMeditationCacheSegment(bad), false, JSON.stringify(bad));
      assert.throws(
        () => guidedMeditationCacheDestPath(userDataDir, bad, 'hash', 'audio'),
        new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID),
        `lessonId ${JSON.stringify(bad)}`
      );
      assert.throws(
        () => guidedMeditationCacheDestPath(userDataDir, 'lesson', bad, 'video'),
        new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID),
        `objectHash ${JSON.stringify(bad)}`
      );
    }
    assert.equal(isSafeGuidedMeditationCacheSegment(undefined), false);
    assert.equal(isSafeGuidedMeditationCacheSegment(42), false);
  });

  it('does not delete files outside the cache via crafted remove', () => {
    const { root, userDataDir } = makeUserData();
    const victim = path.join(root, 'delivery.m4a');
    fs.writeFileSync(victim, 'victim');
    assert.throws(
      () => removeGuidedMeditationCacheEntry(userDataDir, '..', '..', 'audio'),
      new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
    );
    assert.equal(fs.readFileSync(victim, 'utf8'), 'victim');
  });

  it('does not write files outside the cache via crafted fetch', async () => {
    const { root, userDataDir } = makeUserData();
    const body = Buffer.from('attacker-bytes');
    await assert.rejects(
      ensureGuidedMeditationCached({
        userDataDir,
        lessonId: '..',
        objectHash: '..',
        kind: 'audio',
        url: 'https://example.test/a.m4a',
        fetch: fetchMock(body)
      }),
      new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
    );
    assert.equal(fs.existsSync(path.join(root, 'delivery.m4a')), false);
    assert.equal(fs.existsSync(path.join(userDataDir, 'delivery.m4a')), false);
  });

  it('still downloads and removes a legitimate cache entry', async () => {
    const { userDataDir } = makeUserData();
    const body = Buffer.from('guided-meditation-fixture');
    const result = await ensureGuidedMeditationCached({
      userDataDir,
      lessonId: 'concepts-habits-intro',
      kind: 'audio',
      url: 'https://example.test/a.m4a',
      objectHash: 'testhash',
      expectedBytes: body.length,
      fetch: fetchMock(body)
    });
    assert.equal(result.fromCache, false);
    assert.equal(fs.existsSync(result.path), true);
    removeGuidedMeditationCacheEntry(
      userDataDir,
      'concepts-habits-intro',
      'testhash',
      'audio'
    );
    assert.equal(fs.existsSync(result.path), false);
  });

  it('rejects a symlinked lesson directory that points outside the cache', async () => {
    const { root, userDataDir } = makeUserData();
    const outside = path.join(root, 'outside');
    fs.mkdirSync(outside);
    fs.mkdirSync(path.join(userDataDir, 'guided-meditation'));
    fs.symlinkSync(outside, path.join(userDataDir, 'guided-meditation', 'linked'));
    assert.throws(
      () => guidedMeditationCacheDestPath(userDataDir, 'linked', 'h', 'audio'),
      new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
    );
    const body = Buffer.from('attacker-bytes');
    await assert.rejects(
      ensureGuidedMeditationCached({
        userDataDir,
        lessonId: 'linked',
        objectHash: 'h',
        kind: 'audio',
        url: 'https://example.test/a.m4a',
        fetch: fetchMock(body)
      }),
      new RegExp(GUIDED_MEDITATION_CACHE_PATH_INVALID)
    );
    assert.equal(fs.existsSync(path.join(outside, 'h', 'delivery.m4a')), false);
  });

  it('IPC fetch / remove report invalid cache segments instead of touching disk', async () => {
    const { root, userDataDir } = makeUserData();
    const victim = path.join(root, 'delivery.m4a');
    fs.writeFileSync(victim, 'victim');
    /** @type {Map<string, Function>} */
    const handlers = new Map();
    registerGuidedMeditationIpc(
      { handle: (channel, fn) => handlers.set(channel, fn) },
      { getUserDataDir: () => userDataDir }
    );
    const event = { sender: { send: () => {} } };
    const fetched = await handlers.get('desktop:guided-meditation-fetch')(event, {
      lessonId: '..',
      objectHash: '..',
      kind: 'audio',
      // Allowlisted host so the request reaches the cache-path check (P2-11 URL guard).
      url: 'https://media.twinsology.com/v1/a.m4a'
    });
    assert.deepEqual(fetched, {
      ok: false,
      detail: GUIDED_MEDITATION_CACHE_PATH_INVALID
    });
    const removed = await handlers.get('desktop:guided-meditation-cache-remove')(event, {
      lessonId: '..',
      objectHash: '..',
      kind: 'audio'
    });
    assert.deepEqual(removed, {
      ok: false,
      detail: GUIDED_MEDITATION_CACHE_PATH_INVALID
    });
    assert.equal(fs.readFileSync(victim, 'utf8'), 'victim');
  });
});
