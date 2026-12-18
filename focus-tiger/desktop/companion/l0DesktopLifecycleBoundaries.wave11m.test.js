/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ensureGgufDownloaded,
  isGgufCachedAt,
  l0PartPath
} from './l0Download.js';
import { parseNdjsonLine, runL0Child } from './l0Main.js';
import { disposeQuietly } from './l0Probe.js';
import { pruneLocalConfideTurnsJsonl } from './confideTurnsJsonlPrune.js';

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('Wave 11-M desktop companion L0 lifecycle boundaries', () => {
  it('l0Download verifies SHA-256 on .part before finalizing and fails over cleanly from a corrupt mirror', async () => {
    const dir = tmpDir('ft-w11m-dl-');
    const dest = path.join(dir, 'model.gguf');
    const goodPayload = Buffer.from('GOOD_MODEL_BYTES_1234567890');
    const badPayload = Buffer.from('BAD__MODEL_BYTES_0987654321');
    const expectedSha256 = createHash('sha256').update(goodPayload).digest('hex');

    let badCalls = 0;
    const fetchFn = async (url, init = {}) => {
      const payload = String(url).includes('bad-mirror') ? badPayload : goodPayload;
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': String(payload.byteLength) }
        });
      }
      if (String(url).includes('bad-mirror')) badCalls += 1;
      return new Response(payload, {
        status: 200,
        headers: { 'content-length': String(payload.byteLength) }
      });
    };

    const res = await ensureGgufDownloaded(
      dest,
      ['https://bad-mirror.test/m.gguf', 'https://good-mirror.test/m.gguf'],
      {
        minBytes: 8,
        expectedSha256,
        fetch: fetchFn,
        sleep: async () => {}
      }
    );
    assert.ok(badCalls >= 1);
    assert.equal(res.url, 'https://good-mirror.test/m.gguf');
    assert.equal(fs.readFileSync(dest).equals(goodPayload), true);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('l0Download rejects corrupt single mirror without polluting destPath or leaving corrupt .part', async () => {
    const dir = tmpDir('ft-w11m-dl-bad-');
    const dest = path.join(dir, 'model.gguf');
    const badPayload = Buffer.from('CORRUPT_PAYLOAD_12345');
    const fetchFn = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': String(badPayload.byteLength) }
        });
      }
      return new Response(badPayload, {
        status: 200,
        headers: { 'content-length': String(badPayload.byteLength) }
      });
    };

    await assert.rejects(
      ensureGgufDownloaded(dest, ['https://only-bad.test/m.gguf'], {
        minBytes: 4,
        expectedSha256: 'a'.repeat(64),
        fetch: fetchFn,
        sleep: async () => {}
      }),
      /model_sha256_mismatch/
    );
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(l0PartPath(dest)), false);
  });

  it('l0Download isGgufCachedAt handles directory path and missing path without throwing', () => {
    const dir = tmpDir('ft-w11m-stat-');
    assert.equal(isGgufCachedAt(dir, 1), false);
    assert.equal(isGgufCachedAt(path.join(dir, 'missing.gguf'), 1), false);
  });

  it('l0Download ignores Content-Length: 0 header and falls back to HEAD length', async () => {
    const dir = tmpDir('ft-w11m-cl0-');
    const dest = path.join(dir, 'model.gguf');
    const payload = Buffer.from('VALID_MODEL_BYTES');
    const fetchFn = async (_url, init = {}) => {
      if (init.method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-length': String(payload.byteLength) }
        });
      }
      return new Response(payload, {
        status: 200,
        headers: { 'content-length': '0' }
      });
    };
    const res = await ensureGgufDownloaded(dest, 'https://mirror.test/m.gguf', {
      minBytes: 4,
      fetch: fetchFn,
      sleep: async () => {}
    });
    assert.equal(res.bytes, payload.byteLength);
    assert.equal(fs.readFileSync(dest).equals(payload), true);
  });

  it('l0Main parseNdjsonLine returns null for non-object JSON primitives and arrays', () => {
    assert.equal(parseNdjsonLine('null'), null);
    assert.equal(parseNdjsonLine('123'), null);
    assert.equal(parseNdjsonLine('"hello"'), null);
    assert.equal(parseNdjsonLine('[1,2,3]'), null);
    assert.deepEqual(parseNdjsonLine('{"event":"ready"}'), { event: 'ready' });
  });

  it('l0Main runL0Child flushes trailing NDJSON without newline on close and ignores post-exit go()', async () => {
    const dir = tmpDir('ft-w11m-child-');
    const childScript = path.join(dir, 'fakeChild.mjs');
    fs.writeFileSync(
      childScript,
      `process.stdout.write(JSON.stringify({ event: 'done', report: { ok: true, tokensPerSec: 12 } }));`
    );
    const session = runL0Child({ childPath: childScript });
    const report = await session.finished;
    assert.deepEqual(report, { ok: true, tokensPerSec: 12 });
    // Calling go() after child has exited must not throw EPIPE
    assert.doesNotThrow(() => session.go());
  });

  it('l0Probe disposeQuietly disposes context -> model -> llama and clears timeout timer', async () => {
    const order = [];
    const context = {
      async dispose() {
        order.push('context');
      }
    };
    const model = {
      async dispose() {
        order.push('model');
      }
    };
    const llama = {
      async dispose() {
        order.push('llama');
      }
    };

    const origSetTimeout = globalThis.setTimeout;
    const origClearTimeout = globalThis.clearTimeout;
    let scheduled = 0;
    let cleared = 0;
    globalThis.setTimeout = (...args) => {
      scheduled += 1;
      return origSetTimeout(...args);
    };
    globalThis.clearTimeout = (id) => {
      cleared += 1;
      return origClearTimeout(id);
    };
    try {
      await disposeQuietly(null, null, null, 8000);
      assert.equal(scheduled, 0);

      await disposeQuietly(context, model, llama, 8000);
      assert.deepEqual(order, ['context', 'model', 'llama']);
      assert.equal(scheduled, 1);
      assert.equal(cleared, 1);
    } finally {
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
    }
  });

  it('confideTurnsJsonlPrune guards invalid userDataDir and writes pruned content atomically without temp leftovers', async () => {
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(''), { pruned: false, dropped: 0 });
    assert.deepEqual(await pruneLocalConfideTurnsJsonl(null), { pruned: false, dropped: 0 });

    const dir = tmpDir('ft-w11m-prune-');
    const l2Dir = path.join(dir, 'companion-l2');
    fs.mkdirSync(l2Dir, { recursive: true });
    const turnsPath = path.join(l2Dir, 'turns.jsonl');
    const nowMs = Date.UTC(2026, 11, 18, 12, 0, 0);
    const oldAt = new Date(nowMs - 400 * 86400_000).toISOString();
    const freshAt = new Date(nowMs - 1 * 86400_000).toISOString();
    fs.writeFileSync(
      turnsPath,
      `${JSON.stringify({ kind: 'l3_generate', at: oldAt, text: 'old' })}\n${JSON.stringify({ kind: 'l3_generate', at: freshAt, text: 'fresh' })}\n`
    );

    const res = await pruneLocalConfideTurnsJsonl(dir, nowMs);
    assert.equal(res.pruned, true);
    assert.equal(res.dropped, 1);
    const remaining = fs.readFileSync(turnsPath, 'utf8').trim().split('\n');
    assert.equal(remaining.length, 1);
    assert.equal(JSON.parse(remaining[0]).text, 'fresh');
    const filesInDir = fs.readdirSync(l2Dir);
    assert.deepEqual(filesInDir, ['turns.jsonl']);
  });
});
