/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guard for yinPersonalMemoryPersistence.js / l0Download.js / l0GgufSha256.js.
// All network is mocked via opts.fetch; every file lives in a /tmp temp dir removed in afterEach.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import {
  ensureGgufDownloaded,
  l0MetaPath,
  l0PartPath
} from './l0Download.js';
import { sha256FileHex, verifyGgufSha256 } from './l0GgufSha256.js';
import * as P from './yinPersonalMemoryPersistence.js';

const dirs = [];
function tmpDir(prefix = 'ft-l0-mem-guard-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) {
    const d = dirs.pop();
    try {
      fs.chmodSync(d, 0o755);
      for (const sub of fs.readdirSync(d)) {
        const p = path.join(d, sub);
        if (fs.lstatSync(p).isDirectory()) fs.chmodSync(p, 0o755);
      }
    } catch {
      /* ignore */
    }
    fs.rmSync(d, { recursive: true, force: true });
  }
});

const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

// ---------------------------------------------------------------- memory

function memoryDirEntries(userDataDir) {
  const dir = path.join(userDataDir, P.YIN_PERSONAL_MEMORY_DIRNAME);
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

describe('yinPersonalMemoryPersistence atomic write guard', () => {
  it('replaces the file by rename (new inode) instead of truncating in place', async () => {
    const d = tmpDir();
    await P.setYinPersonalMemoryConsent(d, true);
    const fp = P.yinPersonalMemoryFilePath(d);
    const ino1 = fs.statSync(fp).ino;
    await P.recordYinPersonalMemoryOptOut(d, { turnId: 'turn-1', scope: 'turn' });
    const ino2 = fs.statSync(fp).ino;
    assert.notEqual(ino1, ino2);
    assert.deepEqual(memoryDirEntries(d), [P.YIN_PERSONAL_MEMORY_FILENAME]);
  });

  it('P2 regression: never writes through a symlink at the memory path', async () => {
    const d = tmpDir();
    const outside = tmpDir();
    const victim = path.join(outside, 'victim.txt');
    fs.writeFileSync(victim, 'ORIGINAL');
    fs.mkdirSync(path.join(d, P.YIN_PERSONAL_MEMORY_DIRNAME));
    const fp = P.yinPersonalMemoryFilePath(d);
    fs.symlinkSync(victim, fp);
    await P.setYinPersonalMemoryConsent(d, true);
    assert.equal(fs.readFileSync(victim, 'utf8'), 'ORIGINAL');
    assert.equal(fs.lstatSync(fp).isSymbolicLink(), false);
    assert.equal((await P.readYinPersonalMemoryState(d)).consent, 'granted');
  });

  it('a reader never observes a torn file while writes are in flight', async () => {
    const d = tmpDir();
    await P.setYinPersonalMemoryConsent(d, true);
    const fp = P.yinPersonalMemoryFilePath(d);
    let writing = true;
    const writer = (async () => {
      for (let i = 0; i < 40; i++) {
        await P.recordYinPersonalMemoryOptOut(d, { turnId: 'turn-' + i, scope: 'turn' });
      }
      writing = false;
    })();
    let reads = 0;
    while (writing) {
      const raw = await fs.promises.readFile(fp, 'utf8');
      assert.doesNotThrow(() => JSON.parse(raw));
      reads++;
    }
    await writer;
    assert.ok(reads > 0);
    assert.equal((await P.readYinPersonalMemoryState(d)).rememberOptOuts.length, 40);
  });

  it('serializes concurrent read-modify-write updates (no lost opt-outs)', async () => {
    const d = tmpDir();
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        P.recordYinPersonalMemoryOptOut(d, { turnId: 'turn-' + i, scope: 'turn' })
      )
    );
    assert.equal((await P.readYinPersonalMemoryState(d)).rememberOptOuts.length, 25);
  });

  it('failed replace (target is a directory) rejects and leaves no temp file', async () => {
    const d = tmpDir();
    const fp = P.yinPersonalMemoryFilePath(d);
    fs.mkdirSync(fp, { recursive: true });
    await assert.rejects(P.setYinPersonalMemoryConsent(d, true));
    assert.deepEqual(memoryDirEntries(d), [P.YIN_PERSONAL_MEMORY_FILENAME]);
    assert.equal(fs.statSync(fp).isDirectory(), true);
    // The per-file lock is released after a failure: a later call still settles.
    await assert.rejects(P.setYinPersonalMemoryConsent(d, false));
  });

  it('read-only memory dir: write rejects, previous file stays intact, no temp leak', async () => {
    if (isRoot) return;
    const d = tmpDir();
    await P.setYinPersonalMemoryConsent(d, true);
    const fp = P.yinPersonalMemoryFilePath(d);
    const before = fs.readFileSync(fp, 'utf8');
    const dir = path.dirname(fp);
    fs.chmodSync(dir, 0o555);
    try {
      await assert.rejects(P.setYinPersonalMemoryConsent(d, false));
    } finally {
      fs.chmodSync(dir, 0o755);
    }
    assert.equal(fs.readFileSync(fp, 'utf8'), before);
    assert.deepEqual(memoryDirEntries(d), [P.YIN_PERSONAL_MEMORY_FILENAME]);
  });

  it('companion-l2 blocked by a regular file rejects without crashing', async () => {
    const d = tmpDir();
    fs.writeFileSync(path.join(d, P.YIN_PERSONAL_MEMORY_DIRNAME), 'x');
    await assert.rejects(P.setYinPersonalMemoryConsent(d, true));
    assert.equal((await P.readYinPersonalMemoryState(d)).consent, null);
  });

  it('corrupt / truncated / empty JSON reads as the empty state without throwing', async () => {
    const d = tmpDir();
    await P.setYinPersonalMemoryConsent(d, true);
    const fp = P.yinPersonalMemoryFilePath(d);
    const good = fs.readFileSync(fp, 'utf8');
    for (const bad of ['', '{', good.slice(0, Math.floor(good.length / 2)), 'null', '[]', '\u0000\u0001']) {
      fs.writeFileSync(fp, bad);
      const st = await P.readYinPersonalMemoryState(d);
      assert.equal(st.consent, null);
      assert.deepEqual(st.memories, []);
    }
  });

  it('invalid userData dir: reads empty, writes throw invalid_user_data_dir', async () => {
    for (const bad of ['', '   ', null, undefined, 42]) {
      assert.equal((await P.readYinPersonalMemoryState(bad)).consent, null);
      await assert.rejects(P.writeYinPersonalMemoryState(bad, {}), /invalid_user_data_dir/);
    }
  });

  it('identical re-write is a no-op and keeps the file content', async () => {
    const d = tmpDir();
    const st = await P.setYinPersonalMemoryConsent(d, true);
    const fp = P.yinPersonalMemoryFilePath(d);
    const before = fs.readFileSync(fp, 'utf8');
    await P.writeYinPersonalMemoryState(d, st);
    assert.equal(fs.readFileSync(fp, 'utf8'), before);
    assert.deepEqual(memoryDirEntries(d), [P.YIN_PERSONAL_MEMORY_FILENAME]);
  });
});

// ---------------------------------------------------------------- download

const BODY = Buffer.alloc(4096, 7);
const noSleep = async () => {};

/**
 * @param {{ range?: boolean, failAfter?: number }} [mode]
 */
function mockFetch(mode = {}) {
  const log = [];
  const fn = async (url, init = {}) => {
    const range = init.headers?.range;
    log.push({ method: init.method || 'GET', range: range || null });
    if (init.method === 'HEAD') {
      return new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } });
    }
    if (range && mode.range !== false) {
      const start = Number(/bytes=(\d+)-/.exec(String(range))[1]);
      if (start >= BODY.length) return new Response(null, { status: 416 });
      return new Response(BODY.subarray(start), {
        status: 206,
        headers: { 'content-length': String(BODY.length - start) }
      });
    }
    if (mode.failAfter != null) {
      let sent = 0;
      const stream = new ReadableStream({
        pull(c) {
          if (sent === 0) {
            sent++;
            c.enqueue(new Uint8Array(BODY.subarray(0, mode.failAfter)));
          } else {
            c.error(new Error('ECONNRESET'));
          }
        }
      });
      return new Response(stream, { status: 200, headers: { 'content-length': String(BODY.length) } });
    }
    return new Response(BODY, { status: 200, headers: { 'content-length': String(BODY.length) } });
  };
  fn.log = log;
  return fn;
}

function seedPart(dest, bytes, url = 'https://a.test/m') {
  fs.writeFileSync(l0PartPath(dest), BODY.subarray(0, bytes));
  fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: BODY.length, url }));
}

describe('l0Download stale partial + occupied path guard', () => {
  it('P2 regression: leftover .part + source ignoring Range restarts from byte 0 and completes', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    seedPart(dest, 1000);
    const fetch = mockFetch({ range: false });
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 });
    assert.equal(r.downloaded, true);
    assert.deepEqual(fs.readFileSync(dest), BODY);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
    const gets = fetch.log.filter((e) => e.method === 'GET');
    assert.ok(gets.some((e) => e.range === 'bytes=1000-'));
    assert.ok(gets.some((e) => e.range === null));
  });

  it('a failing source stays bounded (no unbounded restart loop) and leaves no dest', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    seedPart(dest, 1000);
    let gets = 0;
    const fetch = async (_u, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } });
      }
      gets++;
      return new Response(null, { status: 503 });
    };
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 }),
      /model_download_http_503/
    );
    assert.ok(gets <= 10, 'gets=' + gets);
  });

  it('range-capable source still resumes the leftover .part instead of restarting', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    seedPart(dest, 1000);
    const fetch = mockFetch({ range: true });
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 });
    assert.equal(r.bytes, BODY.length);
    const gets = fetch.log.filter((e) => e.method === 'GET');
    assert.deepEqual(gets.map((e) => e.range), ['bytes=1000-']);
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('mid-stream disconnect keeps the .part for a later Range resume', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', {
        fetch: mockFetch({ failAfter: 1000, range: false }),
        sleep: noSleep,
        minBytes: 1
      })
    );
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.statSync(l0PartPath(dest)).size, 1000);
    const fetch = mockFetch({ range: true });
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 });
    assert.equal(r.bytes, BODY.length);
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('P2 regression: dest path occupied by a directory is cleared and downloaded', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    fs.mkdirSync(dest);
    fs.writeFileSync(path.join(dest, 'junk'), 'x');
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(r.downloaded, true);
    assert.equal(fs.statSync(dest).isFile(), true);
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('P2 regression: dest directory is never reported as a cached model', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    fs.mkdirSync(dest);
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(fs.statSync(r.path).isFile(), true);
  });

  it('P2 regression: .part path occupied by a directory is cleared and downloaded', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    fs.mkdirSync(l0PartPath(dest));
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(r.downloaded, true);
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('P2 regression: .meta.json occupied by a directory no longer fails with EISDIR', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    fs.writeFileSync(l0PartPath(dest), BODY.subarray(0, 100));
    fs.mkdirSync(l0MetaPath(dest));
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(r.downloaded, true);
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('P2 regression: .part symlink to a file outside the cache dir is removed, target untouched', async () => {
    const dir = tmpDir();
    const outside = tmpDir();
    const victim = path.join(outside, 'victim.bin');
    fs.writeFileSync(victim, 'KEEP');
    const dest = path.join(dir, 'm.gguf');
    fs.symlinkSync(victim, l0PartPath(dest));
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(r.downloaded, true);
    assert.equal(fs.readFileSync(victim, 'utf8'), 'KEEP');
    assert.deepEqual(fs.readFileSync(dest), BODY);
  });

  it('dangling dest symlink is removed and replaced by the downloaded file', async () => {
    const dir = tmpDir();
    const dest = path.join(dir, 'm.gguf');
    fs.symlinkSync(path.join(dir, 'nowhere'), dest);
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1
    });
    assert.equal(r.downloaded, true);
    assert.equal(fs.lstatSync(dest).isSymbolicLink(), false);
    assert.equal(fs.existsSync(path.join(dir, 'nowhere')), false);
  });

  it('observation: oversized .part still reports mirror_length_mismatch and keeps the partial', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    fs.writeFileSync(l0PartPath(dest), Buffer.alloc(BODY.length + 904, 7));
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', { fetch: mockFetch(), sleep: noSleep, minBytes: 1 }),
      /model_download_mirror_length_mismatch/
    );
    assert.equal(fs.statSync(l0PartPath(dest)).size, BODY.length + 904);
  });

  it('offline (fetch rejects) surfaces the network error and creates no dest', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    const fetch = async () => {
      throw new TypeError('fetch failed');
    };
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 }),
      /fetch failed/
    );
    assert.equal(fs.existsSync(dest), false);
  });

  it('HTTP 404 / 403 fail with model_download_http_<status> and leave no dest', async () => {
    for (const status of [403, 404]) {
      const dest = path.join(tmpDir(), 'm.gguf');
      const fetch = async (_u, init = {}) =>
        init.method === 'HEAD'
          ? new Response(null, { status, headers: {} })
          : new Response('nope', { status });
      await assert.rejects(
        ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 }),
        new RegExp('model_download_http_' + status)
      );
      assert.equal(fs.existsSync(dest), false);
    }
  });

  it('redirect-followed 200 (res.url differs) downloads normally', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    const fetch = async (_u, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } });
      }
      assert.equal(init.redirect, 'follow');
      const res = new Response(BODY, { status: 200, headers: { 'content-length': String(BODY.length) } });
      Object.defineProperty(res, 'url', { value: 'https://cdn.test/redirected' });
      Object.defineProperty(res, 'redirected', { value: true });
      return res;
    };
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { fetch, sleep: noSleep, minBytes: 1 });
    assert.equal(r.bytes, BODY.length);
  });

  it('sha mismatch on the finished .part discards it so the next run starts clean', async () => {
    const dest = path.join(tmpDir(), 'm.gguf');
    const wrong = 'a'.repeat(64);
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', {
        fetch: mockFetch(),
        sleep: noSleep,
        minBytes: 1,
        expectedSha256: wrong
      }),
      /model_sha256_mismatch/
    );
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
    const right = createHash('sha256').update(BODY).digest('hex');
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      fetch: mockFetch(),
      sleep: noSleep,
      minBytes: 1,
      expectedSha256: right
    });
    assert.equal(r.downloaded, true);
  });
});

// ---------------------------------------------------------------- sha256

describe('l0GgufSha256 edge guard', () => {
  it('directory path throws EISDIR (no fd leak) and missing path throws ENOENT', () => {
    const d = tmpDir();
    assert.throws(() => sha256FileHex(d), (e) => e.code === 'EISDIR');
    assert.throws(() => verifyGgufSha256(d, 'a'.repeat(64)), (e) => e.code === 'EISDIR');
    assert.throws(() => sha256FileHex(path.join(d, 'missing')), (e) => e.code === 'ENOENT');
    assert.throws(() => verifyGgufSha256(path.join(d, 'missing'), 'a'.repeat(64)), /model_sha256_file_missing/);
  });

  it('dangling symlink throws ENOENT', () => {
    const d = tmpDir();
    const l = path.join(d, 'link');
    fs.symlinkSync(path.join(d, 'nope'), l);
    assert.throws(() => sha256FileHex(l), (e) => e.code === 'ENOENT');
  });

  it('non-string expected digest is rejected as expected_missing', () => {
    const d = tmpDir();
    const f = path.join(d, 'f');
    fs.writeFileSync(f, 'abc');
    for (const bad of [null, undefined, 123, {}, [], 'zz', 'a'.repeat(63)]) {
      assert.throws(() => verifyGgufSha256(f, bad), /model_sha256_expected_missing/);
    }
  });

  it('uppercase expected digest with surrounding whitespace matches', () => {
    const d = tmpDir();
    const f = path.join(d, 'f');
    fs.writeFileSync(f, 'abc');
    const hex = sha256FileHex(f);
    verifyGgufSha256(f, '  ' + hex.toUpperCase() + '\n');
    assert.equal(hex, createHash('sha256').update('abc').digest('hex'));
  });

  it('unreadable file throws EACCES', () => {
    if (isRoot) return;
    const d = tmpDir();
    const f = path.join(d, 'f');
    fs.writeFileSync(f, 'abc');
    fs.chmodSync(f, 0);
    try {
      assert.throws(() => sha256FileHex(f), (e) => e.code === 'EACCES');
    } finally {
      fs.chmodSync(f, 0o644);
    }
  });
});
