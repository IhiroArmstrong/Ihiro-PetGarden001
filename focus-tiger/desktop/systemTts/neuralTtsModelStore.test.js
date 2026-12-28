/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  NEURAL_TTS_REQUIRED_ASSETS,
  downloadAssetAtomic,
  ensureNeuralTtsModelsReady,
  getModelReadiness,
  resolveNeuralTtsModelsDir,
  validateNeuralTtsManifest
} from './neuralTtsModelStore.js';

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yin-tts-store-'));
  try {
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function payloads() {
  return {
    'model_q8f16.onnx': Buffer.from('kokoro-model-bytes-v1'),
    'voices/bf_emma.bin': Buffer.from('bf-emma-voice'),
    'voices/jf_alpha.bin': Buffer.from('jf-alpha-voice')
  };
}

function manifestFor(files, base = 'https://models.example.test/') {
  return {
    version: 'kokoro-82m-v1.0',
    assets: Object.entries(files).map(([relativePath, buf]) => ({
      relativePath,
      sha256: sha256(buf),
      bytes: buf.length,
      url: base + relativePath
    }))
  };
}

function responseFrom(status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body ?? '');
  return new Response(status === 416 ? null : buf, { status, headers });
}

function makeFetch(files, options = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const relativePath = String(url).replace('https://models.example.test/', '');
    const range = init.headers && (init.headers.Range || init.headers.range);
    calls.push({ relativePath, range: range || null });
    if (typeof options.onCall === 'function') {
      const override = await options.onCall({ relativePath, range, calls, files });
      if (override) return override;
    }
    const buf = files[relativePath];
    if (!buf) return responseFrom(404, 'missing');
    if (range) {
      const start = Number(/^bytes=(\d+)-$/.exec(range)?.[1] ?? 0);
      if (start >= buf.length) return responseFrom(416, '');
      if (options.ignoreRange) return responseFrom(200, buf);
      return responseFrom(206, buf.subarray(start), {
        'content-range': `bytes ${start}-${buf.length - 1}/${buf.length}`
      });
    }
    return responseFrom(200, buf);
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

async function listPartFiles(dir) {
  const found = [];
  async function walk(current) {
    let entries = [];
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch (err) {
      if (err && err.code === 'ENOENT') return;
      throw err;
    }
    for (const entry of entries) {
      const next = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(next);
      else if (entry.name.endsWith('.part')) found.push(next);
    }
  }
  await walk(dir);
  return found;
}

describe('neuralTtsModelStore directory resolution', () => {
  it('prefers an explicit modelsDir, then userDataDir, then macOS Application Support', () => {
    assert.equal(
      resolveNeuralTtsModelsDir({ modelsDir: '/tmp/custom-tts', userDataDir: '/tmp/user-data' }),
      path.resolve('/tmp/custom-tts')
    );
    assert.equal(
      resolveNeuralTtsModelsDir({ userDataDir: '/tmp/user-data', platform: 'darwin', homeDir: '/Users/yin' }),
      path.resolve('/tmp/user-data', 'models', 'tts')
    );
    assert.equal(
      resolveNeuralTtsModelsDir({ platform: 'darwin', homeDir: '/Users/yin' }),
      path.resolve('/Users/yin', 'Library', 'Application Support', 'Samatia', 'models', 'tts')
    );
  });
});

describe('neuralTtsModelStore readiness', () => {
  it('returns not_downloaded for a missing directory without throwing', async () => {
    await withTempDir(async (dir) => {
      const modelsDir = path.join(dir, 'missing', 'models', 'tts');
      const result = await getModelReadiness({ modelsDir });
      assert.equal(result.ready, false);
      assert.equal(result.status, 'not_downloaded');
      assert.equal(result.modelsDir, path.resolve(modelsDir));
      assert.deepEqual(result.missingAssets, [...NEURAL_TTS_REQUIRED_ASSETS]);
    });
  });

  it('returns not_downloaded when the directory exists but assets are missing', async () => {
    await withTempDir(async (dir) => {
      const result = await getModelReadiness({ modelsDir: dir });
      assert.equal(result.ready, false);
      assert.equal(result.status, 'not_downloaded');
    });
  });
});

describe('neuralTtsModelStore download', () => {
  it('downloads atomically, writes manifest.json, and reports ready with no leftover .part files', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const manifest = manifestFor(files);
      const fetchImpl = makeFetch(files);
      const result = await ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest,
        fetchImpl,
        retryDelaysMs: [0, 0]
      });
      assert.equal(result.ok, true);
      assert.equal(result.ready, true);
      assert.equal(result.status, 'ready');
      assert.equal(result.manifestVersion, 'kokoro-82m-v1.0');
      assert.deepEqual(result.verifiedAssets, [...NEURAL_TTS_REQUIRED_ASSETS]);
      const stored = JSON.parse(await fs.readFile(path.join(dir, 'manifest.json'), 'utf8'));
      assert.equal(stored.version, 'kokoro-82m-v1.0');
      assert.equal(stored.assets.length, 3);
      assert.deepEqual(await listPartFiles(dir), []);
      const readiness = await getModelReadiness({ modelsDir: dir });
      assert.equal(readiness.ready, true);
      assert.equal(readiness.status, 'ready');
    });
  });

  it('rejects a checksum mismatch, deletes the .part file, and leaves an existing valid asset untouched', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const good = files['model_q8f16.onnx'];
      const finalPath = path.join(dir, 'model_q8f16.onnx');
      await fs.writeFile(finalPath, good);
      const corrupt = Buffer.from('not-the-model');
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(Buffer.from('expected-other-bytes')),
        bytes: corrupt.length,
        fetchImpl: async () => responseFrom(200, corrupt),
        retryDelaysMs: [0]
      });
      assert.equal(result.ok, false);
      assert.equal(result.status, 'checksum_mismatch');
      assert.deepEqual(await fs.readFile(finalPath), good);
      await assert.rejects(fs.stat(finalPath + '.part'), { code: 'ENOENT' });
    });
  });

  it('resumes an existing .part with 206 Partial Content', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      const partPath = path.join(dir, 'model_q8f16.onnx.part');
      await fs.writeFile(partPath, full.subarray(0, 4));
      const fetchImpl = makeFetch({ 'model_q8f16.onnx': full });
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        fetchImpl
      });
      assert.equal(result.ok, true);
      assert.equal(fetchImpl.calls[0].range, 'bytes=4-');
      assert.deepEqual(await fs.readFile(path.join(dir, 'model_q8f16.onnx')), full);
      assert.deepEqual(await listPartFiles(dir), []);
    });
  });

  it('restarts from byte 0 when a resume request receives 200 OK', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      await fs.writeFile(path.join(dir, 'model_q8f16.onnx.part'), Buffer.from('ZZZZ'));
      const fetchImpl = makeFetch({ 'model_q8f16.onnx': full }, { ignoreRange: true });
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        fetchImpl
      });
      assert.equal(result.ok, true);
      assert.equal(fetchImpl.calls[0].range, 'bytes=4-');
      assert.deepEqual(await fs.readFile(path.join(dir, 'model_q8f16.onnx')), full);
    });
  });

  it('restarts from byte 0 when a resume request receives 416', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      await fs.writeFile(path.join(dir, 'model_q8f16.onnx.part'), Buffer.from('stale-partial-bytes'));
      const fetchImpl = makeFetch({ 'model_q8f16.onnx': full });
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        fetchImpl
      });
      assert.equal(result.ok, true);
      assert.equal(fetchImpl.calls[0].range, 'bytes=19-');
      assert.equal(fetchImpl.calls[1].range, null);
      assert.deepEqual(await fs.readFile(path.join(dir, 'model_q8f16.onnx')), full);
      assert.deepEqual(await listPartFiles(dir), []);
    });
  });

  it('retries a transient network failure and then succeeds', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      let failures = 0;
      const fetchImpl = makeFetch(files, {
        onCall: async () => {
          if (failures < 1) {
            failures += 1;
            throw new Error('socket hang up');
          }
          return null;
        }
      });
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'voices/bf_emma.bin',
        url: 'https://models.example.test/voices/bf_emma.bin',
        sha256: sha256(files['voices/bf_emma.bin']),
        bytes: files['voices/bf_emma.bin'].length,
        fetchImpl,
        maxRetries: 2,
        retryDelaysMs: [0, 0]
      });
      assert.equal(result.ok, true);
      assert.equal(failures, 1);
      assert.deepEqual(await fs.readFile(path.join(dir, 'voices', 'bf_emma.bin')), files['voices/bf_emma.bin']);
    });
  });

  it('degrades to network_unavailable after persistent failures without throwing', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const manifest = manifestFor(files);
      let calls = 0;
      const result = await ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest,
        fetchImpl: async () => {
          calls += 1;
          return responseFrom(503, 'busy');
        },
        maxRetries: 2,
        retryDelaysMs: [0, 0]
      });
      assert.equal(result.ok, false);
      assert.equal(result.ready, false);
      assert.equal(result.status, 'network_unavailable');
      assert.equal(calls, 3);
    });
  });

  it('returns disk_full when the disk-space precheck fails, without throwing', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      let fetched = 0;
      const result = await ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest: manifestFor(files),
        fetchImpl: async () => {
          fetched += 1;
          return responseFrom(200, 'nope');
        },
        diskSpaceChecker: () => false
      });
      assert.equal(result.ok, false);
      assert.equal(result.status, 'disk_full');
      assert.equal(fetched, 0);
    });
  });

  it('maps an ENOSPC write failure to disk_full without throwing', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      const err = Object.assign(new Error('no space'), { code: 'ENOSPC' });
      const result = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        fetchImpl: async () => ({
          status: 200,
          ok: true,
          headers: { get: () => null },
          body: new ReadableStream({
            pull() {
              throw err;
            }
          })
        })
      });
      assert.equal(result.ok, false);
      assert.equal(result.status, 'disk_full');
    });
  });
});

describe('neuralTtsModelStore manifest path safety', () => {
  it('rejects path traversal in manifest relativePath', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const manifest = manifestFor(files);
      manifest.assets[0].relativePath = '../outside.onnx';
      const validated = validateNeuralTtsManifest(manifest, dir);
      assert.equal(validated.ok, false);
      assert.equal(validated.status, 'invalid_asset_path');

      const readiness = await getModelReadiness({ modelsDir: dir, expectedManifest: manifest });
      assert.equal(readiness.ready, false);
      assert.equal(readiness.status, 'invalid_asset_path');

      const ensured = await ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest,
        fetchImpl: async () => {
          throw new Error('must not download');
        }
      });
      assert.equal(ensured.ok, false);
      assert.equal(ensured.status, 'invalid_asset_path');
    });
  });
});

async function listFiles(dir) {
  const found = [];
  async function walk(current) {
    let entries = [];
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch (err) {
      if (err && err.code === 'ENOENT') return;
      throw err;
    }
    for (const entry of entries) {
      const next = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(next);
      else found.push(path.relative(dir, next));
    }
  }
  await walk(dir);
  return found.sort();
}

async function waitFor(predicate, label) {
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('timed out waiting for ' + label);
}

/** Response whose body yields one chunk and then stalls until the request is aborted. */
function stallingResponse(onChunk) {
  return {
    status: 200,
    ok: true,
    headers: { get: () => null },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('partial-'));
        onChunk();
      },
      cancel() {}
    })
  };
}

describe('neuralTtsModelStore abort signal', () => {
  it('returns a structured cancellation for a pre-aborted download without fetching or writing', async () => {
    await withTempDir(async (dir) => {
      const modelsDir = path.join(dir, 'models', 'tts');
      const controller = new AbortController();
      controller.abort();
      let fetched = 0;
      const full = Buffer.from('abcdefghij');
      const result = await downloadAssetAtomic({
        modelsDir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        signal: controller.signal,
        fetchImpl: async () => {
          fetched += 1;
          return responseFrom(200, full);
        }
      });
      assert.equal(result.ok, false);
      assert.equal(result.aborted, true);
      assert.equal(result.status, 'aborted');
      assert.equal(result.reason, 'aborted');
      assert.equal(result.relativePath, 'model_q8f16.onnx');
      assert.equal(fetched, 0);
      await assert.rejects(fs.stat(modelsDir), { code: 'ENOENT' });
      assert.deepEqual(await listFiles(dir), []);
    });
  });

  it('returns a structured not-ready cancellation for a pre-aborted ensure without fetching', async () => {
    await withTempDir(async (dir) => {
      const modelsDir = path.join(dir, 'models', 'tts');
      const controller = new AbortController();
      controller.abort();
      let fetched = 0;
      const result = await ensureNeuralTtsModelsReady({
        modelsDir,
        manifest: manifestFor(payloads()),
        signal: controller.signal,
        fetchImpl: async () => {
          fetched += 1;
          return responseFrom(200, 'nope');
        }
      });
      assert.equal(result.ok, false);
      assert.equal(result.ready, false);
      assert.equal(result.aborted, true);
      assert.equal(result.status, 'aborted');
      assert.equal(result.reason, 'aborted');
      assert.equal(fetched, 0);
      await assert.rejects(fs.stat(modelsDir), { code: 'ENOENT' });
      assert.deepEqual(await listFiles(dir), []);
    });
  });

  it('aborts a streaming download, closes the writer, and removes the partial file', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      const finalPath = path.join(dir, 'model_q8f16.onnx');
      const controller = new AbortController();
      let chunkSeen;
      const chunkPromise = new Promise((resolve) => {
        chunkSeen = resolve;
      });
      let passedSignal = null;
      const pending = downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        signal: controller.signal,
        maxRetries: 2,
        retryDelaysMs: [0, 0],
        fetchImpl: async (_url, init = {}) => {
          passedSignal = init.signal || null;
          return stallingResponse(chunkSeen);
        }
      });
      await chunkPromise;
      await waitFor(async () => {
        try {
          const stat = await fs.stat(finalPath + '.part');
          return stat.size > 0;
        } catch {
          return false;
        }
      }, 'partial file');
      controller.abort();
      const result = await pending;
      assert.equal(result.ok, false);
      assert.equal(result.aborted, true);
      assert.equal(result.status, 'aborted');
      assert.equal(result.reason, 'aborted');
      assert.equal(passedSignal, controller.signal);
      assert.deepEqual(await listPartFiles(dir), []);
      await assert.rejects(fs.stat(finalPath), { code: 'ENOENT' });
      assert.deepEqual(await listFiles(dir), []);
    });
  });

  it('aborts while fetch is still pending even if fetch ignores the signal', async () => {
    await withTempDir(async (dir) => {
      const full = Buffer.from('abcdefghij');
      const controller = new AbortController();
      let started;
      const startedPromise = new Promise((resolve) => {
        started = resolve;
      });
      const pending = downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(full),
        bytes: full.length,
        signal: controller.signal,
        fetchImpl: () => {
          started();
          return new Promise(() => {});
        }
      });
      await startedPromise;
      controller.abort();
      const result = await pending;
      assert.equal(result.ok, false);
      assert.equal(result.aborted, true);
      assert.equal(result.status, 'aborted');
      assert.deepEqual(await listFiles(dir), []);
    });
  });

  it('keeps an existing verified asset when a replacement download is aborted mid-stream', async () => {
    await withTempDir(async (dir) => {
      const previous = Buffer.from('previous-model');
      const next = Buffer.from('next-model-bytes');
      const finalPath = path.join(dir, 'model_q8f16.onnx');
      await fs.writeFile(finalPath, previous);
      const controller = new AbortController();
      let chunkSeen;
      const chunkPromise = new Promise((resolve) => {
        chunkSeen = resolve;
      });
      const pending = downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(next),
        bytes: next.length,
        signal: controller.signal,
        fetchImpl: async () => stallingResponse(chunkSeen)
      });
      await chunkPromise;
      await waitFor(async () => {
        try {
          return (await fs.stat(finalPath + '.part')).size > 0;
        } catch {
          return false;
        }
      }, 'partial file');
      controller.abort();
      const result = await pending;
      assert.equal(result.aborted, true);
      assert.deepEqual(await fs.readFile(finalPath), previous);
      assert.deepEqual(await listPartFiles(dir), []);
    });
  });

  it('stops ensure mid-loop so the next asset is never requested and no partial remains', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const controller = new AbortController();
      const calls = [];
      let chunkSeen;
      const chunkPromise = new Promise((resolve) => {
        chunkSeen = resolve;
      });
      const pending = ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest: manifestFor(files),
        signal: controller.signal,
        retryDelaysMs: [0, 0],
        fetchImpl: async (url) => {
          const relativePath = String(url).replace('https://models.example.test/', '');
          calls.push(relativePath);
          if (relativePath === 'model_q8f16.onnx') return responseFrom(200, files[relativePath]);
          return stallingResponse(chunkSeen);
        }
      });
      await chunkPromise;
      await waitFor(async () => (await listPartFiles(dir)).length > 0, 'partial voice file');
      controller.abort();
      const result = await pending;
      assert.equal(result.ok, false);
      assert.equal(result.ready, false);
      assert.equal(result.aborted, true);
      assert.equal(result.status, 'aborted');
      assert.equal(result.reason, 'aborted');
      assert.deepEqual(calls, ['model_q8f16.onnx', 'voices/bf_emma.bin']);
      assert.deepEqual(await listPartFiles(dir), []);
      await assert.rejects(fs.stat(path.join(dir, 'voices', 'bf_emma.bin')), { code: 'ENOENT' });
      await assert.rejects(fs.stat(path.join(dir, 'voices', 'jf_alpha.bin')), { code: 'ENOENT' });
      await assert.rejects(fs.stat(path.join(dir, 'manifest.json')), { code: 'ENOENT' });
      assert.deepEqual(await fs.readFile(path.join(dir, 'model_q8f16.onnx')), files['model_q8f16.onnx']);
    });
  });

  it('still downloads normally when the signal is present but not aborted', async () => {
    await withTempDir(async (dir) => {
      const files = payloads();
      const controller = new AbortController();
      const fetchImpl = makeFetch(files);
      const result = await ensureNeuralTtsModelsReady({
        modelsDir: dir,
        manifest: manifestFor(files),
        fetchImpl,
        signal: controller.signal,
        retryDelaysMs: [0, 0]
      });
      assert.equal(result.ok, true);
      assert.equal(result.ready, true);
      assert.equal(result.status, 'ready');
      assert.equal(result.aborted, undefined);
      assert.equal(controller.signal.aborted, false);
      assert.deepEqual(await listPartFiles(dir), []);

      const single = files['model_q8f16.onnx'];
      const direct = await downloadAssetAtomic({
        modelsDir: dir,
        relativePath: 'model_q8f16.onnx',
        url: 'https://models.example.test/model_q8f16.onnx',
        sha256: sha256(single),
        bytes: single.length,
        signal: new AbortController().signal,
        fetchImpl: async () => responseFrom(200, single)
      });
      assert.equal(direct.ok, true);
      assert.equal(direct.skipped, true);
    });
  });
});
