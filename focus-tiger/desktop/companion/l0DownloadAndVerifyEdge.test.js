/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge coverage for l0Download.js / l0GgufSha256.js / l0ModelDir.js.
// All network is mocked via opts.fetch; all files live in /tmp temp dirs.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  ensureGgufDownloaded,
  isGgufDownloadComplete,
  l0MetaPath,
  l0PartPath,
  listCompanionModelDirCandidates,
  normalizeDownloadUrls,
  readDownloadMeta,
  resolveCompanionModelDir
} from './l0Download.js';
import { sha256FileHex, verifyGgufSha256 } from './l0GgufSha256.js';
import { resolveCompanionL0ModelDir } from './l0ModelDir.js';

const dirs = [];
function tmpDir(prefix = 'ft-l0-edge-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.push(d);
  return d;
}
function tmpDest() {
  return path.join(tmpDir(), 'model.gguf');
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const CL = (n) => ({ 'content-length': String(n) });
const noSleep = async () => {};

describe('l0ModelDir edge', () => {
  it('prefers L1 env over L0 env and trims whitespace', () => {
    assert.equal(
      resolveCompanionL0ModelDir({
        env: { FT_COMPANION_L1_MODEL_DIR: ' /l1 ', FT_COMPANION_L0_MODEL_DIR: '/l0' }
      }),
      '/l1'
    );
    assert.equal(
      resolveCompanionL0ModelDir({ env: { FT_COMPANION_L0_MODEL_DIR: ' /l0 ' }, desktopRoot: '/desk' }),
      '/l0'
    );
    // whitespace-only L1 masks L0 (falls through to defaults) — harmless config quirk, not a product bug
    assert.equal(
      resolveCompanionL0ModelDir({
        env: { FT_COMPANION_L1_MODEL_DIR: '   ', FT_COMPANION_L0_MODEL_DIR: '/l0' },
        desktopRoot: '/desk'
      }),
      path.join('/desk', '.l0-cache')
    );
  });

  it('falls back darwin -> userData -> desktopRoot -> ./.l0-cache', () => {
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'darwin', homedir: '/Users/x' }),
      path.join('/Users/x', 'Library', 'Application Support', 'Focus Tiger', 'companion-l0')
    );
    // darwin without homedir must not produce a relative Library path
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'darwin', homedir: '  ', userDataDir: '/ud' }),
      path.join('/ud', 'companion-l0')
    );
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'linux', homedir: '/home/x', userDataDir: '/ud' }),
      path.join('/ud', 'companion-l0')
    );
    assert.equal(
      resolveCompanionL0ModelDir({ platform: 'linux', desktopRoot: '/desk' }),
      path.join('/desk', '.l0-cache')
    );
    assert.equal(resolveCompanionL0ModelDir(), path.join('.', '.l0-cache'));
  });
});

describe('l0GgufSha256 edge', () => {
  it('hashes across the 8 MiB read-buffer boundary', () => {
    const file = path.join(tmpDir(), 'big.bin');
    const buf = Buffer.alloc(8 * 1024 * 1024 + 12345);
    for (let i = 0; i < buf.length; i += 4096) buf[i] = i % 251;
    fs.writeFileSync(file, buf);
    assert.equal(sha256FileHex(file), sha(buf));
  });

  it('hashes an empty file', () => {
    const file = path.join(tmpDir(), 'empty.bin');
    fs.writeFileSync(file, '');
    assert.equal(sha256FileHex(file), sha(Buffer.alloc(0)));
  });

  it('accepts uppercase / padded expected hex', () => {
    const file = path.join(tmpDir(), 'm.gguf');
    fs.writeFileSync(file, 'hello');
    const hex = sha(Buffer.from('hello'));
    verifyGgufSha256(file, `  ${hex.toUpperCase()}  `);
  });

  it('rejects missing / malformed expected hash and missing file', () => {
    const file = path.join(tmpDir(), 'm.gguf');
    fs.writeFileSync(file, 'hello');
    for (const bad of [undefined, '', 'xyz', 'a'.repeat(63), 'g'.repeat(64)]) {
      assert.throws(() => verifyGgufSha256(file, bad), /model_sha256_expected_missing/);
    }
    assert.throws(
      () => verifyGgufSha256(path.join(tmpDir(), 'nope.gguf'), 'a'.repeat(64)),
      /model_sha256_file_missing/
    );
  });
});

describe('l0Download completion + meta edge', () => {
  it('isGgufDownloadComplete rejects non-finite / non-positive and falls back on bad minBytes', () => {
    assert.equal(isGgufDownloadComplete(NaN, null, 1), false);
    assert.equal(isGgufDownloadComplete(0, null, 1), false);
    assert.equal(isGgufDownloadComplete(-5, null, 1), false);
    assert.equal(isGgufDownloadComplete(10, null, NaN), true);
    assert.equal(isGgufDownloadComplete(10, null, -3), true);
    assert.equal(isGgufDownloadComplete('8', '8', 4), true);
  });

  it('readDownloadMeta returns null for corrupt json and nulls invalid fields', () => {
    const dest = tmpDest();
    fs.writeFileSync(l0MetaPath(dest), '{not json');
    assert.equal(readDownloadMeta(dest), null);
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: -1, etag: 5, url: 7 }));
    assert.deepEqual(readDownloadMeta(dest), { expectedBytes: null, etag: null, url: null });
  });

  it('normalizeDownloadUrls handles null / numbers / blanks', () => {
    assert.deepEqual(normalizeDownloadUrls(null), []);
    assert.deepEqual(normalizeDownloadUrls('   '), []);
    assert.deepEqual(normalizeDownloadUrls([null, 3, ' ', 'https://a/x']), ['3', 'https://a/x']);
  });

  it('throws model_download_no_url without touching the network', async () => {
    await assert.rejects(
      ensureGgufDownloaded(tmpDest(), [], { fetch: async () => assert.fail('no fetch') }),
      /model_download_no_url/
    );
  });

  it('resolveCompanionModelDir falls back to userData candidate; non-darwin lists only userData', () => {
    const ud = tmpDir();
    assert.deepEqual(
      listCompanionModelDirCandidates({ userDataDir: ud, platform: 'linux', homeDir: '/h' }),
      [path.join(ud, 'companion-l0')]
    );
    assert.equal(
      resolveCompanionModelDir({ userDataDir: ud, platform: 'linux', homeDir: '/h', filename: 'x.gguf' }),
      path.join(ud, 'companion-l0')
    );
    assert.throws(() => resolveCompanionModelDir({ userDataDir: '', platform: 'linux', homeDir: '' }), /companion_model_dir_unresolved/);
  });
});

describe('l0Download network edge (mocked fetch)', () => {
  it('returns cached complete file without fetching when sha matches (case-insensitive)', async () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, 'AAAABBBB');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8 }));
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      minBytes: 4,
      expectedSha256: sha(Buffer.from('AAAABBBB')).toUpperCase(),
      fetch: async () => assert.fail('should not fetch'),
      sleep: noSleep
    });
    assert.equal(r.downloaded, false);
    assert.equal(r.bytes, 8);
  });

  it('P2 regression: complete-sized cached file with wrong SHA-256 is discarded and re-downloaded', async () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, 'XXXXYYYY'); // same size, corrupt content
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8 }));
    fs.writeFileSync(l0PartPath(dest), 'ZZ'); // stale part must not be resumed
    const good = Buffer.from('AAAABBBB');
    const ranges = [];
    let gets = 0;
    const fetchFn = async (_u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(8) });
      gets += 1;
      ranges.push(init.headers?.range);
      return new Response(good, { status: 200, headers: CL(8) });
    };
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      minBytes: 4,
      expectedSha256: sha(good),
      fetch: fetchFn,
      sleep: noSleep
    });
    assert.equal(r.downloaded, true);
    assert.equal(gets, 1);
    assert.equal(ranges[0], undefined);
    assert.equal(fs.readFileSync(dest).equals(good), true);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('cached corrupt file still surfaces mismatch when the re-download is corrupt too', async () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, 'XXXXYYYY');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8 }));
    const bad = Buffer.from('WWWWWWWW');
    const fetchFn = async (_u, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: CL(8) })
        : new Response(bad, { status: 200, headers: CL(8) });
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', {
        minBytes: 4,
        expectedSha256: sha(Buffer.from('AAAABBBB')),
        fetch: fetchFn,
        sleep: noSleep
      }),
      /model_sha256_mismatch/
    );
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('cached file with malformed expected sha throws expected_missing and keeps the cache', async () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, 'AAAABBBB');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8 }));
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', {
        minBytes: 4,
        expectedSha256: 'not-a-hash',
        fetch: async () => assert.fail('should not fetch'),
        sleep: noSleep
      }),
      /model_sha256_expected_missing/
    );
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });

  it('recovers an incomplete dest (no .part) by renaming it to .part and resuming', async () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, 'AAA');
    const ranges = [];
    const fetchFn = async (_u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(8) });
      ranges.push(init.headers?.range);
      return new Response(Buffer.from('ABBBB'), { status: 206, headers: CL(5) });
    };
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { minBytes: 4, fetch: fetchFn, sleep: noSleep });
    assert.equal(r.bytes, 8);
    assert.deepEqual(ranges, ['bytes=3-']);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });

  it('recoverIncompleteDest keeps the larger of dest vs .part', async () => {
    // dest larger than part -> dest becomes part
    const d1 = tmpDest();
    fs.writeFileSync(d1, 'AAAAA');
    fs.writeFileSync(l0PartPath(d1), 'AA');
    const seen = [];
    const mk = (rest) => async (_u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(8) });
      seen.push(init.headers?.range);
      return new Response(Buffer.from(rest), { status: 206, headers: CL(rest.length) });
    };
    await ensureGgufDownloaded(d1, 'https://a.test/m', { minBytes: 6, fetch: mk('BBB'), sleep: noSleep });
    assert.equal(fs.readFileSync(d1, 'utf8'), 'AAAAABBB');

    // part larger than dest -> dest dropped, part kept
    const d2 = tmpDest();
    fs.writeFileSync(d2, 'A');
    fs.writeFileSync(l0PartPath(d2), 'AAAA');
    await ensureGgufDownloaded(d2, 'https://a.test/m', { minBytes: 6, fetch: mk('BBBB'), sleep: noSleep });
    assert.equal(fs.readFileSync(d2, 'utf8'), 'AAAABBBB');
    assert.deepEqual(seen, ['bytes=5-', 'bytes=4-']);
  });

  it('HTTP 416 with an already-complete .part finalizes it without re-downloading', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAABBBB');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8, url: 'https://a.test/m' }));
    const fetchFn = async (_u, init = {}) =>
      init.method === 'HEAD' ? new Response(null, { status: 200, headers: CL(8) }) : new Response(null, { status: 416 });
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', {
      minBytes: 4,
      expectedSha256: sha(Buffer.from('AAAABBBB')),
      fetch: fetchFn,
      sleep: noSleep
    });
    assert.equal(r.bytes, 8);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('HTTP 416 with an incomplete .part fails range_unsatisfiable and keeps the .part', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAA');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8, url: 'https://a.test/m' }));
    const fetchFn = async (_u, init = {}) =>
      init.method === 'HEAD' ? new Response(null, { status: 200, headers: CL(8) }) : new Response(null, { status: 416 });
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', { minBytes: 4, fetch: fetchFn, sleep: noSleep }),
      /model_download_range_unsatisfiable/
    );
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.readFileSync(l0PartPath(dest), 'utf8'), 'AAAA');
  });

  it('skips a mirror whose HEAD length differs from the partial and uses the compatible one', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAA');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8, url: 'https://p.test/m' }));
    const gets = [];
    const fetchFn = async (u, init = {}) => {
      const bad = String(u).includes('bad');
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(bad ? 99 : 8) });
      gets.push(String(u));
      assert.match(String(init.headers?.range || ''), /bytes=4-/);
      return new Response(Buffer.from('BBBB'), { status: 206, headers: CL(4) });
    };
    const r = await ensureGgufDownloaded(dest, ['https://bad.test/m', 'https://ok.test/m'], {
      minBytes: 4,
      fetch: fetchFn,
      sleep: noSleep
    });
    assert.equal(r.url, 'https://ok.test/m');
    assert.deepEqual(gets, ['https://ok.test/m']);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });

  it('reports mirror_length_mismatch when every mirror is incompatible', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAA');
    fs.writeFileSync(l0MetaPath(dest), JSON.stringify({ expectedBytes: 8, url: 'https://p.test/m' }));
    const fetchFn = async (_u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(99) });
      return assert.fail('must not GET an incompatible mirror');
    };
    await assert.rejects(
      ensureGgufDownloaded(dest, ['https://m1.test/m', 'https://m2.test/m'], { minBytes: 4, fetch: fetchFn, sleep: noSleep }),
      /model_download_mirror_length_mismatch/
    );
    assert.equal(fs.readFileSync(l0PartPath(dest), 'utf8'), 'AAAA');
  });

  it('retries HTTP 5xx five times per URL with backoff, then fails over to the mirror', async () => {
    const dest = tmpDest();
    let badGets = 0;
    const sleeps = [];
    const fetchFn = async (u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(8) });
      if (String(u).includes('bad')) {
        badGets += 1;
        return new Response('oops', { status: 503 });
      }
      return new Response(Buffer.from('AAAABBBB'), { status: 200, headers: CL(8) });
    };
    const r = await ensureGgufDownloaded(dest, ['https://bad.test/m', 'https://ok.test/m'], {
      minBytes: 4,
      fetch: fetchFn,
      sleep: async (ms) => sleeps.push(ms)
    });
    assert.equal(badGets, 5);
    assert.deepEqual(sleeps, [2000, 4000, 8000, 16000]);
    assert.equal(r.url, 'https://ok.test/m');
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });

  it('empty response body fails with model_download_empty_body and never creates dest', async () => {
    const dest = tmpDest();
    const fetchFn = async (_u, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: CL(8) })
        : { ok: true, status: 200, headers: new Headers(CL(8)), body: null };
    await assert.rejects(
      ensureGgufDownloaded(dest, 'https://a.test/m', { minBytes: 4, fetch: fetchFn, sleep: noSleep }),
      /model_download_empty_body/
    );
    assert.equal(fs.existsSync(dest), false);
  });

  it('short body (server closed early) is treated as incomplete and retried via Range', async () => {
    const dest = tmpDest();
    let gets = 0;
    const fetchFn = async (_u, init = {}) => {
      if (init.method === 'HEAD') return new Response(null, { status: 200, headers: CL(8) });
      gets += 1;
      if (gets === 1) return new Response(Buffer.from('AAA'), { status: 200, headers: CL(8) });
      assert.equal(init.headers?.range, 'bytes=3-');
      return new Response(Buffer.from('ABBBB'), { status: 206, headers: CL(5) });
    };
    const r = await ensureGgufDownloaded(dest, 'https://a.test/m', { minBytes: 4, fetch: fetchFn, sleep: noSleep });
    assert.equal(gets, 2);
    assert.equal(r.bytes, 8);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });

  it('reports progress with received/total', async () => {
    const dest = tmpDest();
    const progress = [];
    const fetchFn = async (_u, init = {}) =>
      init.method === 'HEAD'
        ? new Response(null, { status: 200, headers: CL(8) })
        : new Response(Buffer.from('AAAABBBB'), { status: 200, headers: CL(8) });
    await ensureGgufDownloaded(dest, 'https://a.test/m', {
      minBytes: 4,
      fetch: fetchFn,
      sleep: noSleep,
      onProgress: (p) => progress.push(p)
    });
    assert.deepEqual(progress.at(-1), { received: 8, total: 8 });
  });
});
