/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  canReusePartOnMirror,
  ensureGgufDownloaded,
  isGgufCachedAt,
  isGgufDownloadComplete,
  l0MetaPath,
  l0PartPath,
  listCompanionModelDirCandidates,
  normalizeDownloadUrls,
  readDownloadMeta,
  resolveCompanionModelDir,
  writeDownloadMeta
} from '../../desktop/companion/l0Download.js';

function tmpDest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-l0-dl-'));
  return path.join(dir, 'model.gguf');
}

function bufferBody(buf) {
  return new Response(buf);
}

describe('L0 GGUF resume download', () => {
  it('treats known Content-Length as the only complete size', () => {
    assert.equal(isGgufDownloadComplete(400_000_000, null, 400_000_000), true);
    assert.equal(isGgufDownloadComplete(2_081_000_000, 2_500_000_000, 400_000_000), false);
    assert.equal(isGgufDownloadComplete(2_500_000_000, 2_500_000_000, 400_000_000), true);
    assert.equal(isGgufDownloadComplete(100, 100, 400), false);
  });

  it('reuses a partial only when the mirror length matches', () => {
    assert.equal(
      canReusePartOnMirror({
        partBytes: 100,
        expectedBytes: 250,
        headLength: 250
      }),
      true
    );
    assert.equal(
      canReusePartOnMirror({
        partBytes: 100,
        expectedBytes: 250,
        headLength: 180
      }),
      false
    );
    assert.equal(
      canReusePartOnMirror({
        partBytes: 0,
        expectedBytes: null,
        headLength: null
      }),
      true
    );
  });

  it('normalizes a url string or list', () => {
    assert.deepEqual(normalizeDownloadUrls(' https://a/x '), ['https://a/x']);
    assert.deepEqual(normalizeDownloadUrls(['https://a/x', '', 'https://b/x']), [
      'https://a/x',
      'https://b/x'
    ]);
  });


  it('isGgufCachedAt skips download when dest is complete', () => {
    const dest = tmpDest();
    fs.writeFileSync(dest, Buffer.alloc(8, 1));
    writeDownloadMeta(dest, { expectedBytes: 8, url: 'https://example.test/m.gguf' });
    assert.equal(isGgufCachedAt(dest, 4), true);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('reuses a complete GGUF from packaged Focus Tiger when desktop:dev userData only has a partial', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-l0-home-'));
    const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-l0-desktop-'));
    const packagedDir = path.join(
      home,
      'Library',
      'Application Support',
      'Focus Tiger',
      'companion-l0'
    );
    const devDir = path.join(userData, 'companion-l0');
    fs.mkdirSync(packagedDir, { recursive: true });
    fs.mkdirSync(devDir, { recursive: true });
    const filename = 'reuse.gguf';
    const packaged = path.join(packagedDir, filename);
    fs.writeFileSync(packaged, Buffer.alloc(8, 1));
    writeDownloadMeta(packaged, { expectedBytes: 8 });
    fs.writeFileSync(path.join(devDir, `${filename}.part`), Buffer.alloc(2, 2));
    const resolved = resolveCompanionModelDir({
      userDataDir: userData,
      homeDir: home,
      platform: 'darwin',
      filename,
      minBytes: 4
    });
    assert.equal(resolved, packagedDir);
    const candidates = listCompanionModelDirCandidates({
      userDataDir: userData,
      homeDir: home,
      platform: 'darwin'
    });
    assert.equal(candidates[0], devDir);
    assert.equal(candidates.includes(packagedDir), true);
    fs.rmSync(home, { recursive: true, force: true });
    fs.rmSync(userData, { recursive: true, force: true });
  });

  it('resumes from .part after a dropped connection', async () => {
    const dest = tmpDest();
    let gets = 0;
    const fetchFn = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': '8' }
        });
      }
      gets += 1;
      const range = String(init.headers?.range || '');
      if (gets === 1) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-length': '8' }),
          body: {
            getReader() {
              let sent = false;
              return {
                async read() {
                  if (!sent) {
                    sent = true;
                    return { done: false, value: Buffer.from('AAAA') };
                  }
                  throw new Error('ECONNRESET');
                }
              };
            }
          }
        };
      }
      assert.match(range, /bytes=4-/);
      return new Response(Buffer.from('BBBB'), {
        status: 206,
        headers: {
          'content-length': '4',
          'content-range': 'bytes 4-7/8'
        }
      });
    };

    const row = await ensureGgufDownloaded(dest, 'https://example.test/m.gguf', {
      minBytes: 4,
      fetch: fetchFn,
      sleep: async () => {}
    });
    assert.equal(row.bytes, 8);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
    assert.equal(readDownloadMeta(dest)?.expectedBytes, 8);
    assert.equal(gets, 2);
  });

  it('restarts from byte 0 when a source answers 200 instead of 206', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAA');
    fs.writeFileSync(
      l0MetaPath(dest),
      JSON.stringify({ expectedBytes: 8, url: 'https://example.test/m.gguf' })
    );
    const getRanges = [];
    const fetchFn = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': '8' }
        });
      }
      getRanges.push(new Headers(init.headers || {}).get('range'));
      return new Response(Buffer.from('AAAABBBB'), {
        status: 200,
        headers: { 'content-length': '8' }
      });
    };
    // Previously this rejected with source_no_range and kept the .part, so every
    // later launch failed the same way. It now drops the stale partial once and
    // re-downloads from byte 0.
    const row = await ensureGgufDownloaded(dest, 'https://example.test/m.gguf', {
      minBytes: 4,
      fetch: fetchFn,
      sleep: async () => {}
    });
    assert.equal(row.downloaded, true);
    // First GET resumes with Range; after the stale partial is dropped the retry starts at byte 0.
    assert.deepEqual(getRanges, ['bytes=4-', null]);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('fails over to the next mirror without wiping a compatible partial', async () => {
    const dest = tmpDest();
    fs.writeFileSync(l0PartPath(dest), 'AAAA');
    fs.writeFileSync(
      l0MetaPath(dest),
      JSON.stringify({ expectedBytes: 8, url: 'https://primary.test/m.gguf' })
    );
    const fetchFn = async (url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': '8' }
        });
      }
      if (String(url).includes('primary')) {
        throw new Error('ECONNRESET');
      }
      assert.match(String(init.headers?.range || ''), /bytes=4-/);
      return new Response(Buffer.from('BBBB'), {
        status: 206,
        headers: { 'content-length': '4' }
      });
    };
    const row = await ensureGgufDownloaded(
      dest,
      ['https://primary.test/m.gguf', 'https://mirror.test/m.gguf'],
      { minBytes: 4, fetch: fetchFn, sleep: async () => {} }
    );
    assert.equal(row.url, 'https://mirror.test/m.gguf');
    assert.equal(fs.readFileSync(dest, 'utf8'), 'AAAABBBB');
  });
});
