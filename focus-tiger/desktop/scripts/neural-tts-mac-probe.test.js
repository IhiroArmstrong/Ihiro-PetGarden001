/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  PROBE_REASON,
  defaultNeuralTtsModelsDir,
  formatProbeSummary,
  inspectModelAssets,
  parseProbeArgs,
  runNeuralTtsMacProbe
} from './neural-tts-mac-probe.js';

const scriptPath = fileURLToPath(new URL('./neural-tts-mac-probe.js', import.meta.url));
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'neural-tts-mac-probe-'));

after(() => {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

let counter = 0;
function freshDir(name) {
  counter += 1;
  return path.join(tmpRoot, `${name}-${counter}`);
}

function writeCompleteModels(dir) {
  fs.mkdirSync(path.join(dir, 'voices'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'model_q8f16.onnx'), Buffer.alloc(2048, 1));
  fs.writeFileSync(path.join(dir, 'voices', 'bf_emma.bin'), Buffer.alloc(1024, 2));
  fs.writeFileSync(path.join(dir, 'voices', 'jf_alpha.bin'), Buffer.alloc(1024, 3));
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({
      version: 'kokoro-82m-v1.0',
      assets: [
        { relativePath: 'model_q8f16.onnx', sha256: 'a'.repeat(64), bytes: 2048, url: 'https://example.invalid/m' },
        { relativePath: 'voices/bf_emma.bin', sha256: 'b'.repeat(64), bytes: 1024, url: 'https://example.invalid/e' },
        { relativePath: 'voices/jf_alpha.bin', sha256: 'c'.repeat(64), bytes: 1024, url: 'https://example.invalid/j' }
      ]
    })
  );
  return dir;
}

function lineCount(text) {
  return text.replace(/\n+$/, '').split('\n').length;
}

function mockEngineFactory(record, behavior = {}) {
  return (options) => {
    record.createdWith = options;
    const engine = {
      disposed: 0,
      async synthesize(text, request) {
        record.calls.push({ text, request });
        if (behavior.throwOn === request.voiceId) throw new Error('mock inference exploded');
        if (behavior.failOn === request.voiceId) {
          return { ok: false, reason: 'inference_failed', message: 'mock failure' };
        }
        const pcm = new Float32Array(2400);
        for (let i = 0; i < pcm.length; i += 1) pcm[i] = 0.25 * Math.sin(i / 7);
        return {
          ok: true,
          pcm,
          sampleRate: 24000,
          rmsEnvelope: [0.01, 0.12, 0.2, 0.05],
          voiceId: request.voiceId
        };
      },
      async dispose() {
        engine.disposed += 1;
        record.disposed = engine.disposed;
      }
    };
    record.engine = engine;
    return engine;
  };
}

describe('neural-tts-mac-probe args', () => {
  it('parses defaults, --dry-run, --models-dir and --out', () => {
    const d = parseProbeArgs([]);
    assert.equal(d.dryRun, false);
    assert.equal(d.modelsDir, defaultNeuralTtsModelsDir());
    assert.equal(d.out, null);
    assert.ok(d.modelsDir.endsWith(path.join('Library', 'Application Support', 'Samatia', 'models', 'tts')));

    const p = parseProbeArgs(['--dry-run', '--models-dir', '/tmp/m', '--out=/tmp/o/s.json']);
    assert.equal(p.dryRun, true);
    assert.equal(p.modelsDir, '/tmp/m');
    assert.equal(p.out, '/tmp/o/s.json');
    assert.throws(() => parseProbeArgs(['--models-dir']), /requires/);
    assert.throws(() => parseProbeArgs(['--bogus']), /unknown/);
  });
});

describe('neural-tts-mac-probe dry-run', () => {
  it('function mode skips inference and reports missing models without throwing', async () => {
    let engineCreated = false;
    const dir = freshDir('absent');
    const r = await runNeuralTtsMacProbe({
      dryRun: true,
      modelsDir: dir,
      createEngine: () => {
        engineCreated = true;
        return null;
      },
      checkOnnxRuntime: () => ({ available: false, reason: PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE })
    });
    assert.equal(engineCreated, false);
    assert.equal(r.exitCode, 0);
    assert.equal(r.ok, false);
    assert.equal(r.modelsReady, false);
    assert.equal(r.reason, PROBE_REASON.MODELS_DIR_MISSING);
    assert.equal(r.synthesis.ran, false);
    assert.equal(r.synthesis.skippedReason, PROBE_REASON.DRY_RUN);
    assert.deepEqual(r.models.missing, ['model_q8f16.onnx', 'voices/bf_emma.bin', 'voices/jf_alpha.bin', 'manifest.json']);
    const lines = lineCount(formatProbeSummary(r));
    assert.ok(lines >= 3 && lines <= 5, `summary lines ${lines}`);
  });

  it('CLI --dry-run exits 0 and prints a 3-5 line receipt', () => {
    const dir = freshDir('cli-dry');
    const out = path.join(freshDir('cli-out'), 'nested', 'summary.json');
    const run = spawnSync(process.execPath, [scriptPath, '--dry-run', '--models-dir', dir, '--out', out], {
      encoding: 'utf8',
      timeout: 30000
    });
    assert.equal(run.status, 0, run.stderr);
    const lines = lineCount(run.stdout);
    assert.ok(lines >= 3 && lines <= 5, `stdout lines ${lines}: ${run.stdout}`);
    assert.match(run.stdout, /dry-run/);
    assert.match(run.stdout, /synthesis: skipped \(dry_run\)/);
    const saved = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(saved.dryRun, true);
    assert.equal(saved.modelsReady, false);
    assert.equal(saved.exitCode, 0);
  });
});

describe('neural-tts-mac-probe missing models (live)', () => {
  it('returns a structured degraded report and does not create an engine', async () => {
    const dir = freshDir('live-missing');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'model_q8f16.onnx'), Buffer.alloc(10, 1));
    fs.writeFileSync(path.join(dir, 'manifest.json'), '{not json');
    let created = false;
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: () => ({ available: true }),
      createEngine: () => {
        created = true;
        return null;
      }
    });
    assert.equal(created, false);
    assert.equal(r.ok, false);
    assert.equal(r.modelsReady, false);
    assert.equal(r.exitCode, 1);
    assert.ok([PROBE_REASON.MODELS_INCOMPLETE, PROBE_REASON.MANIFEST_INVALID].includes(r.reason));
    assert.ok(r.models.missing.includes('voices/bf_emma.bin'));
    assert.ok(r.models.missing.includes('voices/jf_alpha.bin'));
    assert.equal(r.models.manifestParsed, false);
  });

  it('flags an unparsable manifest when all files are present', () => {
    const dir = writeCompleteModels(freshDir('bad-manifest'));
    fs.writeFileSync(path.join(dir, 'manifest.json'), 'nope');
    const m = inspectModelAssets(dir);
    assert.equal(m.modelsReady, false);
    assert.equal(m.reason, PROBE_REASON.MANIFEST_INVALID);
  });
});

describe('neural-tts-mac-probe benchmark', () => {
  it('runs EN bf_emma and JA jf_alpha, disposes the engine and writes --out JSON', async () => {
    const dir = writeCompleteModels(freshDir('complete'));
    const out = path.join(freshDir('out'), 'deep', 'summary.json');
    const record = { calls: [], disposed: 0 };
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      out,
      checkOnnxRuntime: async () => ({ available: true }),
      createEngine: mockEngineFactory(record)
    });
    assert.equal(r.modelsReady, true);
    assert.equal(r.models.manifestVersion, 'kokoro-82m-v1.0');
    assert.equal(record.createdWith.modelsDir, dir);
    assert.equal(r.ok, true);
    assert.equal(r.exitCode, 0);
    assert.equal(r.synthesis.ran, true);
    assert.equal(record.disposed, 1);
    assert.equal(r.synthesis.disposed, true);
    assert.deepEqual(record.calls.map((c) => [c.request.locale, c.request.voiceId]), [
      ['en', 'bf_emma'],
      ['ja', 'jf_alpha']
    ]);
    const [en, ja] = r.synthesis.benchmarks;
    for (const b of [en, ja]) {
      assert.equal(b.ok, true);
      assert.equal(b.sampleRate, 24000);
      assert.equal(b.pcmSampleCount, 2400);
      assert.equal(b.rmsPeak, 0.2);
      assert.equal(typeof b.latencyMs, 'number');
      assert.ok(b.latencyMs >= 0);
      assert.equal(typeof b.firstChunkLatencyMs, 'number');
    }
    assert.equal(en.voiceId, 'bf_emma');
    assert.equal(ja.voiceId, 'jf_alpha');
    const saved = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(saved.ok, true);
    assert.equal(saved.synthesis.benchmarks.length, 2);
    assert.equal(saved.synthesis.benchmarks[1].pcmSampleCount, 2400);
    const lines = lineCount(formatProbeSummary(r));
    assert.ok(lines >= 3 && lines <= 5, `summary lines ${lines}`);
  });

  it('computes rmsPeak from PCM when no envelope is returned', async () => {
    const dir = writeCompleteModels(freshDir('pcm-peak'));
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: () => ({ available: true }),
      createEngine: () => ({
        synthesize: async () => ({ ok: true, pcm: new Float32Array(480).fill(0.5), sampleRate: 24000 }),
        dispose: async () => {}
      })
    });
    assert.equal(r.ok, true);
    assert.equal(r.synthesis.benchmarks[0].rmsPeak, 0.5);
  });
});

describe('neural-tts-mac-probe degradation', () => {
  it('reports onnx_runtime_unavailable without creating an engine', async () => {
    const dir = writeCompleteModels(freshDir('no-ort'));
    let created = false;
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: async () => {
        throw new Error('Cannot find package onnxruntime-node');
      },
      createEngine: () => {
        created = true;
        return null;
      }
    });
    assert.equal(created, false);
    assert.equal(r.modelsReady, true);
    assert.equal(r.ok, false);
    assert.equal(r.onnxRuntime.available, false);
    assert.equal(r.reason, PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE);
    assert.equal(r.exitCode, 1);
  });

  it('default runtime probe degrades structurally when onnxruntime-node is absent', async () => {
    const dir = writeCompleteModels(freshDir('default-ort'));
    const r = await runNeuralTtsMacProbe({ modelsDir: dir });
    assert.equal(typeof r.onnxRuntime.available, 'boolean');
    if (!r.onnxRuntime.available) {
      assert.equal(r.onnxRuntime.reason, PROBE_REASON.ONNX_RUNTIME_UNAVAILABLE);
      assert.equal(r.ok, false);
    }
  });

  it('reports kokoro_engine_unavailable when the engine module is not present', async () => {
    const dir = writeCompleteModels(freshDir('no-engine'));
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: () => ({ available: true })
    });
    // Slice 2b may or may not be merged; either way the probe must not throw.
    if (!r.synthesis.ran) {
      assert.equal(r.reason, PROBE_REASON.ENGINE_UNAVAILABLE);
      assert.equal(r.exitCode, 1);
    }
    assert.equal(typeof r.ok, 'boolean');
  });

  it('records a structured reason when the engine throws and still disposes', async () => {
    const dir = writeCompleteModels(freshDir('engine-throws'));
    const record = { calls: [], disposed: 0 };
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: () => ({ available: true }),
      createEngine: mockEngineFactory(record, { throwOn: 'bf_emma', failOn: 'jf_alpha' })
    });
    assert.equal(r.ok, false);
    assert.equal(r.exitCode, 1);
    assert.equal(record.disposed, 1);
    assert.equal(r.synthesis.benchmarks[0].ok, false);
    assert.equal(r.synthesis.benchmarks[0].reason, PROBE_REASON.SYNTHESIS_FAILED);
    assert.equal(r.synthesis.benchmarks[1].reason, 'inference_failed');
    assert.equal(r.reason, PROBE_REASON.SYNTHESIS_FAILED);
  });

  it('records engine creation failure structurally', async () => {
    const dir = writeCompleteModels(freshDir('create-fails'));
    const r = await runNeuralTtsMacProbe({
      modelsDir: dir,
      checkOnnxRuntime: () => ({ available: true }),
      createEngine: () => {
        throw new Error('create failed');
      }
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason, PROBE_REASON.ENGINE_CREATE_FAILED);
  });

  it('CLI with bad arguments exits 2 with usage', () => {
    const run = spawnSync(process.execPath, [scriptPath, '--nope'], { encoding: 'utf8', timeout: 30000 });
    assert.equal(run.status, 2);
    assert.match(run.stdout, /usage:/);
  });
});
