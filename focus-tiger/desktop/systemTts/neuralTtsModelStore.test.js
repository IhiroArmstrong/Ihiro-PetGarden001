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
