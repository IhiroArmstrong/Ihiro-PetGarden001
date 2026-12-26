/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local Gemma model download resilience guard:
 * - ENOSPC before download and mid-write -> insufficient_space / INSUFFICIENT_DISK_SPACE
 * - offline / ECONNRESET / terminated / timeout / HTTP 5xx -> controlled codes, .part kept
 * - oversized .part (HTTP 416 loop) and over-long bodies -> corrupt partial discarded
 * - shorter partial meeting HTTP 416 stays kept (existing contract)
 * - retry after failure reaches ready with the verified file
 * Snapshots never carry raw Node messages, paths, HTTP strings or stacks.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { L0_INSUFFICIENT_DISK_SPACE_CODE } from './l0DiskSpace.js';
import { ensureGgufDownloaded, l0MetaPath, l0PartPath } from './l0Download.js';
import {
  createL0DownloadController,
  sanitizeDownloadErrorCode
} from './l0DownloadController.js';

const BODY = Buffer.alloc(3 * 1024 * 1024, 7);
const BODY_SHA = crypto.createHash('sha256').update(BODY).digest('hex');
const URL_A = 'https://a.test/gemma.gguf';
const noSleep = async () => {};
const RAW_LEAK = /ENOSPC|ECONNRESET|ETIMEDOUT|ENOTFOUND|no space left|socket hang up|\bat \w+|\.gguf|HTTP|fetch failed/i;

let tmpDir = '';
const realCreateWriteStream = fs.createWriteStream;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-model-dl-resilience-'));
});

afterEach(() => {
  fs.createWriteStream = realCreateWriteStream;
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  tmpDir = '';
});

function dest() {
  return path.join(tmpDir, 'model.gguf');
}

function sizeOf(p) {
  return fs.existsSync(p) ? fs.statSync(p).size : -1;
}

/** Range-capable source. `fail` decides per GET whether the body breaks mid-stream. */
function rangeFetch(opts = {}) {
  const log = [];
  let gets = 0;
  const fn = async (_url, init = {}) => {
    const range = init.headers?.range ? String(init.headers.range) : null;
    log.push({ method: init.method || 'GET', range });
    if (init.method === 'HEAD') {
      if (opts.headStatus && opts.headStatus !== 200) {
        return new Response(null, { status: opts.headStatus });
      }
      return new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } });
    }
    gets += 1;
    if (opts.status) return new Response('upstream', { status: opts.status });
    const start = range ? Number(/bytes=(\d+)-/.exec(range)[1]) : 0;
    if (range && start >= BODY.length) return new Response(null, { status: 416 });
    if (opts.breakWhile && opts.breakWhile(gets)) {
      let sent = 0;
      const stream = new ReadableStream({
        pull(c) {
          if (sent++ === 0) {
            c.enqueue(new Uint8Array(BODY.subarray(start, Math.min(BODY.length, start + 512 * 1024))));
          } else {
            c.error(opts.streamError());
          }
        }
      });
      return new Response(stream, {
        status: range ? 206 : 200,
        headers: { 'content-length': String(BODY.length - start) }
      });
    }
    return new Response(BODY.subarray(start), {
      status: range ? 206 : 200,
      headers: { 'content-length': String(BODY.length - start) }
    });
  };
  fn.log = log;
  return fn;
}

function controller(d, fetch, extra = {}) {
  const snaps = [];
  const c = createL0DownloadController({
    destPath: d,
    urls: [URL_A],
    expectedBytes: BODY.length,
    minBytes: 1,
    expectedSha256: BODY_SHA,
    safetyMarginBytes: 0,
    fetch,
    sleep: noSleep,
    onSnapshot: (s) => snaps.push(s),
    ...extra
  });
  return { c, snaps };
}

function assertNoRawLeak(snaps) {
  for (const s of snaps) {
    assert.doesNotMatch(JSON.stringify(s), RAW_LEAK);
  }
}

/** Make the .part write stream fail with ENOSPC after `afterBytes`. */
function injectWriteEnospc(afterBytes) {
  fs.createWriteStream = (p, o) => {
    const real = realCreateWriteStream(p, o);
    const write = real.write.bind(real);
    let written = 0;
    real.write = (chunk, ...rest) => {
      written += chunk.length;
      if (written > afterBytes) {
        const err = Object.assign(new Error('ENOSPC: no space left on device, write'), {
          code: 'ENOSPC',
          syscall: 'write'
        });
        queueMicrotask(() => real.destroy(err));
        return false;
      }
      return write(chunk, ...rest);
    };
    return real;
  };
}

describe('disk space exhaustion', () => {
  it('pre-download check: insufficient space -> controlled code, no fetch, retryable', async () => {
    const d = dest();
    let fetches = 0;
    const { c, snaps } = controller(d, async () => {
      fetches += 1;
      throw new Error('should_not_fetch');
    }, { getAvailableDiskBytes: async () => 1024 });
    c.start();
    const snap = await c.waitForIdle();
    assert.equal(fetches, 0);
    assert.equal(snap.state, 'insufficient_space');
    assert.equal(snap.code, L0_INSUFFICIENT_DISK_SPACE_CODE);
    assert.equal(snap.canRetry, true);
    assertNoRawLeak(snaps);
  });

  it('ENOSPC mid-write -> insufficient_space, no raw ENOSPC/path leak, retry reaches ready', async () => {
    const d = dest();
    injectWriteEnospc(1024 * 1024);
    const { c, snaps } = controller(d, rangeFetch());
    c.start();
    const snap = await c.waitForIdle();
    fs.createWriteStream = realCreateWriteStream;
    assert.equal(snap.state, 'insufficient_space');
    assert.equal(snap.code, L0_INSUFFICIENT_DISK_SPACE_CODE);
    assert.equal(snap.canRetry, true);
    assert.equal(fs.existsSync(d), false);
    assertNoRawLeak(snaps);

    c.start();
    const retry = await c.waitForIdle();
    assert.equal(retry.state, 'ready');
    assert.equal(retry.code, null);
    assert.deepEqual(fs.readFileSync(d), BODY);
    assert.equal(fs.existsSync(l0PartPath(d)), false);
  });

  it('sanitizeDownloadErrorCode maps raw ENOSPC to INSUFFICIENT_DISK_SPACE', () => {
    const err = Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
    assert.equal(sanitizeDownloadErrorCode(err), L0_INSUFFICIENT_DISK_SPACE_CODE);
  });
});

describe('network failures', () => {
  const cases = [
    ['offline fetch failed', () => { throw new TypeError('fetch failed'); }],
    ['DNS ENOTFOUND via cause', () => {
      const e = new TypeError('fetch failed');
      e.cause = Object.assign(new Error('getaddrinfo ENOTFOUND a.test'), { code: 'ENOTFOUND' });
      throw e;
    }],
    ['timeout', () => {
      const e = new Error('The operation was aborted due to timeout');
      e.name = 'TimeoutError';
      throw e;
    }]
  ];

  for (const [name, fail] of cases) {
    it(`${name} -> DOWNLOAD_NETWORK_ERROR, retryable, later retry ready`, async () => {
      const d = dest();
      const { c, snaps } = controller(d, async () => fail());
      c.start();
      const snap = await c.waitForIdle();
      assert.equal(snap.state, 'error');
      assert.equal(snap.code, 'DOWNLOAD_NETWORK_ERROR');
      assert.equal(snap.canRetry, true);
      assert.equal(fs.existsSync(d), false);
      assertNoRawLeak(snaps);

      const { c: c2 } = controller(d, rangeFetch());
      // fresh controller reads disk; start downloads
      c2.start();
      const retry = await c2.waitForIdle();
      assert.equal(retry.state, 'ready');
      assert.deepEqual(fs.readFileSync(d), BODY);
    });
  }

  for (const status of [500, 502, 503, 504]) {
    it(`HTTP ${status} -> DOWNLOAD_NETWORK_ERROR without raw HTTP text`, async () => {
      const d = dest();
      const { c, snaps } = controller(d, rangeFetch({ status }));
      c.start();
      const snap = await c.waitForIdle();
      assert.equal(snap.state, 'error');
      assert.equal(snap.code, 'DOWNLOAD_NETWORK_ERROR');
      assert.equal(snap.canRetry, true);
      assert.equal(fs.existsSync(d), false);
      assertNoRawLeak(snaps);
    });
  }

  for (const [name, streamError] of [
    ['read ECONNRESET', () => Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })],
    ['ETIMEDOUT', () => Object.assign(new Error('read ETIMEDOUT'), { code: 'ETIMEDOUT' })],
    ['undici terminated', () => {
      const e = new TypeError('terminated');
      e.cause = Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' });
      return e;
    }],
    ['socket hang up', () => Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' })]
  ]) {
    it(`mid-stream ${name} -> DOWNLOAD_NETWORK_ERROR, keeps resumable .part, retry resumes to ready`, async () => {
      const d = dest();
      const broken = rangeFetch({ breakWhile: () => true, streamError });
      const { c, snaps } = controller(d, broken);
      c.start();
      const snap = await c.waitForIdle();
      assert.equal(snap.state, 'error');
      assert.equal(snap.code, 'DOWNLOAD_NETWORK_ERROR');
      assert.equal(snap.canRetry, true);
      assert.equal(fs.existsSync(d), false);
      const kept = sizeOf(l0PartPath(d));
      assert.ok(kept > 0 && kept < BODY.length, 'part kept: ' + kept);
      assertNoRawLeak(snaps);

      const good = rangeFetch();
      const resumed = controller(d, good);
      resumed.c.start();
      const retry = await resumed.c.waitForIdle();
      assert.equal(retry.state, 'ready');
      assert.deepEqual(fs.readFileSync(d), BODY);
      const gets = good.log.filter((e) => e.method === 'GET');
      assert.equal(gets[0].range, 'bytes=' + kept + '-');
    });
  }
});

describe('corrupt or oversized partial files', () => {
  it('oversized .part with matching meta: HTTP 416 no longer loops; partial dropped and retry completes', async () => {
    const d = dest();
    fs.writeFileSync(l0PartPath(d), Buffer.alloc(BODY.length + 904, 7));
    fs.writeFileSync(l0MetaPath(d), JSON.stringify({ expectedBytes: BODY.length, url: URL_A }));
    const f = rangeFetch();
    const r = await ensureGgufDownloaded(d, URL_A, {
      minBytes: 1,
      expectedBytes: BODY.length,
      expectedSha256: BODY_SHA,
      fetch: f,
      sleep: noSleep
    });
    assert.equal(r.bytes, BODY.length);
    assert.deepEqual(fs.readFileSync(d), BODY);
    assert.equal(fs.existsSync(l0PartPath(d)), false);
    const gets = f.log.filter((e) => e.method === 'GET');
    assert.ok(gets.some((e) => e.range === null), 'restarted from byte 0');
  });

  it('controller: oversized .part recovers to ready instead of staying in error', async () => {
    const d = dest();
    fs.writeFileSync(l0PartPath(d), Buffer.alloc(BODY.length + 10, 3));
    fs.writeFileSync(l0MetaPath(d), JSON.stringify({ expectedBytes: BODY.length, url: URL_A }));
    const { c, snaps } = controller(d, rangeFetch());
    c.start();
    const snap = await c.waitForIdle();
    assert.equal(snap.state, 'ready');
    assert.deepEqual(fs.readFileSync(d), BODY);
    assertNoRawLeak(snaps);
  });

  it('source sending more bytes than the model size: oversized partial discarded, retry from 0 succeeds', async () => {
    const d = dest();
    const overlong = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } });
      }
      return new Response(Buffer.concat([BODY, Buffer.alloc(100, 1)]), {
        status: 200,
        headers: { 'content-length': String(BODY.length) }
      });
    };
    await assert.rejects(
      ensureGgufDownloaded(d, URL_A, {
        minBytes: 1,
        expectedBytes: BODY.length,
        expectedSha256: BODY_SHA,
        fetch: overlong,
        sleep: noSleep
      }),
      /model_download_incomplete_/
    );
    assert.equal(fs.existsSync(d), false);
    assert.equal(fs.existsSync(l0PartPath(d)), false);

    const good = rangeFetch();
    const r = await ensureGgufDownloaded(d, URL_A, {
      minBytes: 1,
      expectedBytes: BODY.length,
      expectedSha256: BODY_SHA,
      fetch: good,
      sleep: noSleep
    });
    assert.equal(r.bytes, BODY.length);
    assert.deepEqual(fs.readFileSync(d), BODY);
    assert.equal(good.log.filter((e) => e.method === 'GET')[0].range, null);
  });

  it('HTTP 416 on a shorter (incomplete) .part still keeps the partial', async () => {
    const d = dest();
    fs.writeFileSync(l0PartPath(d), BODY.subarray(0, 1000));
    fs.writeFileSync(l0MetaPath(d), JSON.stringify({ expectedBytes: BODY.length, url: URL_A }));
    const f = async (_url, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } })
        : new Response(null, { status: 416 });
    await assert.rejects(
      ensureGgufDownloaded(d, URL_A, { minBytes: 1, fetch: f, sleep: noSleep }),
      /model_download_range_unsatisfiable/
    );
    assert.equal(sizeOf(l0PartPath(d)), 1000);
  });

  it('SHA-256 mismatch on the finished .part discards it; controller reports MODEL_VERIFY_FAILED then retry ready', async () => {
    const d = dest();
    const bad = Buffer.alloc(BODY.length, 9);
    const badFetch = async (_url, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: { 'content-length': String(bad.length) } })
        : new Response(bad, { status: 200, headers: { 'content-length': String(bad.length) } });
    const { c, snaps } = controller(d, badFetch);
    c.start();
    const snap = await c.waitForIdle();
    assert.equal(snap.state, 'error');
    assert.equal(snap.code, 'MODEL_VERIFY_FAILED');
    assert.equal(snap.canRetry, true);
    assert.equal(fs.existsSync(d), false);
    assert.equal(fs.existsSync(l0PartPath(d)), false);
    assertNoRawLeak(snaps);

    c.start();
    const good = controller(d, rangeFetch());
    good.c.start();
    const retry = await good.c.waitForIdle();
    assert.equal(retry.state, 'ready');
    assert.deepEqual(fs.readFileSync(d), BODY);
  });

  it('complete-sized corrupt .part answered with HTTP 416 is discarded by SHA-256 check', async () => {
    const d = dest();
    fs.writeFileSync(l0PartPath(d), Buffer.alloc(BODY.length, 9));
    fs.writeFileSync(l0MetaPath(d), JSON.stringify({ expectedBytes: BODY.length, url: URL_A }));
    const f = async (_url, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: { 'content-length': String(BODY.length) } })
        : new Response(null, { status: 416 });
    await assert.rejects(
      ensureGgufDownloaded(d, URL_A, {
        minBytes: 1,
        expectedSha256: BODY_SHA,
        fetch: f,
        sleep: noSleep
      }),
      /model_sha256_mismatch|model_download_range_unsatisfiable/
    );
    assert.equal(fs.existsSync(d), false);
    assert.equal(fs.existsSync(l0PartPath(d)), false);
  });
});
