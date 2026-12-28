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
import { fileURLToPath } from 'node:url';
import {
  KOKORO_ENGINE_REASON,
  KOKORO_SAMPLE_RATE,
  KOKORO_STYLE_DIM,
  createKokoroOnnxEngine,
  decodeKokoroVoiceStyle,
  resolveKokoroVoice,
  selectKokoroStyleVector
} from './kokoroOnnxEngine.js';
import { phonemizeForKokoro } from './kokoroPhonemizer.js';
import { buildYinLipSyncEnvelope } from '../../src/character/yinLipSyncEnvelope.js';

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

/** Voice file: 510 rows × 256 floats; row r holds the constant r + 1. */
function voiceBytes(rows = 510, fill = (row) => row + 1) {
  const floats = new Float32Array(rows * KOKORO_STYLE_DIM);
  for (let r = 0; r < rows; r += 1) floats.fill(fill(r), r * KOKORO_STYLE_DIM, (r + 1) * KOKORO_STYLE_DIM);
  return Buffer.from(floats.buffer);
}

async function withModels(fn, options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kokoro-onnx-engine-'));
  try {
    const files = {
      'model_q8f16.onnx': Buffer.from('fake-onnx-model'),
      'voices/bf_emma.bin': options.emma ?? voiceBytes(),
      'voices/jf_alpha.bin': options.alpha ?? voiceBytes()
    };
    await fs.mkdir(path.join(dir, 'voices'), { recursive: true });
    for (const [rel, buf] of Object.entries(files)) {
      if (options.omit && options.omit.includes(rel)) continue;
      await fs.writeFile(path.join(dir, rel), buf);
    }
    if (!options.noManifest) {
      const manifest = {
        version: 'kokoro-82m-v1.0',
        assets: Object.entries(files).map(([relativePath, buf]) => ({
          relativePath,
          sha256: sha256(buf),
          bytes: buf.length,
          url: 'https://models.example.test/' + relativePath
        }))
      };
      await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
    }
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function fakePcm(length = 2400) {
  const pcm = new Float32Array(length);
  for (let i = 0; i < length; i += 1) pcm[i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / KOKORO_SAMPLE_RATE);
  return pcm;
}

function mockSessionFactory(options = {}) {
  const calls = [];
  const state = { created: 0, released: 0, modelPaths: [] };
  const factory = async (modelPath) => {
    state.created += 1;
    state.modelPaths.push(modelPath);
    return {
      inputNames: options.inputNames ?? ['input_ids', 'style', 'speed'],
      async run(feeds) {
        calls.push(feeds);
        if (typeof options.onRun === 'function') await options.onRun(feeds, calls.length);
        if (options.throwOnRun) throw new Error('mock inference boom');
        if (options.outputName === 'none') return {};
        const name = options.outputName ?? 'waveform';
        return { [name]: { data: options.pcm ?? fakePcm(), dims: [ (options.pcm ?? fakePcm()).length ] } };
      },
      async release() {
        state.released += 1;
      }
    };
  };
  const createTensor = (type, data, dims) => ({ type, data, dims });
  return { factory, calls, state, createTensor };
}

function engineFor(dir, mock, extra = {}) {
  return createKokoroOnnxEngine({
    modelsDir: dir,
    createInferenceSession: mock.factory,
    createTensor: mock.createTensor,
    ...extra
  });
}

describe('kokoroOnnxEngine', () => {
  it('runs the full EN pipeline with bf_emma and returns 24 kHz PCM + RMS mouth frames', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      const text = 'Return to a single breath.';
      const result = await engine.synthesize(text, { locale: 'en-US' });
      assert.equal(result.ok, true, JSON.stringify(result));
      assert.equal(result.sampleRate, 24000);
      assert.equal(result.voiceId, 'bf_emma');
      assert.equal(result.lang, 'en');
      assert.ok(result.pcm instanceof Float32Array);
      assert.equal(result.durationMs, (result.pcm.length / 24000) * 1000);
      assert.equal(mock.state.modelPaths[0], path.join(dir, 'model_q8f16.onnx'));

      const expected = phonemizeForKokoro(text, { lang: 'en-gb', voice: 'bf_emma' });
      assert.equal(mock.calls.length, expected.chunks.length);
      mock.calls.forEach((feeds, i) => {
        const ids = expected.chunks[i].tokenIds;
        assert.equal(feeds.input_ids.type, 'int64');
        assert.deepEqual(feeds.input_ids.dims, [1, ids.length]);
        assert.deepEqual(Array.from(feeds.input_ids.data, Number), ids);
        assert.equal(Number(feeds.input_ids.data[0]), 0);
        assert.equal(Number(feeds.input_ids.data[ids.length - 1]), 0);
        assert.ok(ids.length <= 512);
        assert.equal(feeds.style.type, 'float32');
        assert.deepEqual(feeds.style.dims, [1, 256]);
        const contentLen = ids.length - 2;
        assert.equal(feeds.style.data[0], contentLen); // row n-1 holds n
        assert.deepEqual(feeds.speed.dims, [1]);
        assert.equal(feeds.speed.data[0], 1);
      });

      const reference = buildYinLipSyncEnvelope(result.pcm, { sampleRate: 24000 });
      assert.deepEqual(result.mouthFrames, reference.frames);
      assert.deepEqual(result.rmsEnvelope, reference.frames.map((f) => f.rms));
      assert.ok(result.mouthFrames.length > 0);
      await engine.dispose();
    });
  });

  it('runs the full JA pipeline with jf_alpha and honours speed + tokens input name', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory({ inputNames: ['tokens', 'style', 'speed'], outputName: 'audio' });
      const engine = engineFor(dir, mock);
      const text = '一つの呼吸に戻りましょう。';
      const result = await engine.synthesize(text, { locale: 'ja-JP', speed: 1.2 });
      assert.equal(result.ok, true, JSON.stringify(result));
      assert.equal(result.voiceId, 'jf_alpha');
      assert.equal(result.lang, 'ja');
      const expected = phonemizeForKokoro(text, { lang: 'ja', voice: 'jf_alpha' });
      assert.ok(mock.calls.length >= 1);
      mock.calls.forEach((feeds, i) => {
        assert.ok(feeds.tokens, 'uses the tokens input name');
        assert.equal(feeds.input_ids, undefined);
        assert.deepEqual(Array.from(feeds.tokens.data, Number), expected.chunks[i].tokenIds);
        assert.ok(Math.abs(feeds.speed.data[0] - 1.2) < 1e-6);
      });
      assert.ok(result.pcm instanceof Float32Array);
      await engine.dispose();
    });
  });

  it('falls back to the first output tensor when it is unnamed', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory({ outputName: 'output_0' });
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, true);
      await engine.dispose();
    });
  });

  it('indexes the style row by phoneme count and clamps out-of-range rows', () => {
    const decoded = decodeKokoroVoiceStyle(voiceBytes());
    assert.equal(decoded.ok, true);
    assert.equal(decoded.rows, 510);
    const one = selectKokoroStyleVector(decoded.data, 1);
    assert.equal(one.row, 0);
    assert.equal(one.style.length, 256);
    assert.equal(one.style[0], 1);
    const mid = selectKokoroStyleVector(decoded.data, 42);
    assert.equal(mid.row, 41);
    assert.equal(mid.style[255], 42);
    const last = selectKokoroStyleVector(decoded.data, 510);
    assert.equal(last.row, 509);
    const over = selectKokoroStyleVector(decoded.data, 999);
    assert.equal(over.row, 509);
    assert.equal(over.clamped, true);
    const zero = selectKokoroStyleVector(decoded.data, 0);
    assert.equal(zero.row, 0);
    assert.equal(zero.clamped, true);
    const short = decodeKokoroVoiceStyle(voiceBytes(3));
    assert.equal(selectKokoroStyleVector(short.data, 100).row, 2);
  });

  it('rejects damaged style files', () => {
    assert.equal(decodeKokoroVoiceStyle(Buffer.alloc(10)).ok, false);
    assert.equal(decodeKokoroVoiceStyle(Buffer.alloc(0)).ok, false);
    assert.equal(decodeKokoroVoiceStyle(null).ok, false);
    const nan = voiceBytes(2);
    nan.writeFloatLE(Number.NaN, 0);
    assert.equal(decodeKokoroVoiceStyle(nan).reason, KOKORO_ENGINE_REASON.VOICE_STYLE_INVALID);
  });

  it('maps locales and voices to the defaults', () => {
    assert.equal(resolveKokoroVoice({ locale: 'en-GB' }).voiceId, 'bf_emma');
    assert.equal(resolveKokoroVoice({ locale: 'ja' }).voiceId, 'jf_alpha');
    assert.equal(resolveKokoroVoice({}).voiceId, 'bf_emma');
    assert.equal(resolveKokoroVoice({ locale: 'zh-CN' }).reason, KOKORO_ENGINE_REASON.UNSUPPORTED_LOCALE);
  });

  it('returns structured results for empty text and unsupported locale', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      assert.equal((await engine.synthesize('   ', { locale: 'en' })).reason, KOKORO_ENGINE_REASON.EMPTY_TEXT);
      assert.equal((await engine.synthesize(null)).reason, KOKORO_ENGINE_REASON.EMPTY_TEXT);
      assert.equal((await engine.synthesize('你好', { locale: 'zh-CN' })).reason, KOKORO_ENGINE_REASON.UNSUPPORTED_LOCALE);
      assert.equal(mock.state.created, 0);
    });
  });

  it('degrades when onnxruntime-node is missing', async () => {
    await withModels(async (dir) => {
      const engine = createKokoroOnnxEngine({
        modelsDir: dir,
        loadRuntime: async () => {
          throw Object.assign(new Error("Cannot find package 'onnxruntime-node'"), { code: 'ERR_MODULE_NOT_FOUND' });
        }
      });
      const result = await engine.synthesize('Hello there.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.ONNX_RUNTIME_UNAVAILABLE);
    });
  });

  it('degrades when the real runtime import is unavailable or present without throwing', async () => {
    await withModels(async (dir) => {
      const engine = createKokoroOnnxEngine({ modelsDir: dir });
      const result = await engine.synthesize('Hello there.', { locale: 'en' });
      // onnxruntime-node is not a dependency here; if some env has it, the fake model fails session creation.
      assert.equal(result.ok, false);
      assert.ok([
        KOKORO_ENGINE_REASON.ONNX_RUNTIME_UNAVAILABLE,
        KOKORO_ENGINE_REASON.SESSION_CREATE_FAILED
      ].includes(result.reason), result.reason);
    });
  });

  it('degrades when the model or voice assets are not ready', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.MODEL_NOT_READY);
      assert.equal(mock.state.created, 0);
    }, { noManifest: true });

    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.MODEL_NOT_READY);
    }, { omit: ['model_q8f16.onnx'] });

    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      const ja = await engine.synthesize('こんにちは。', { locale: 'ja' });
      assert.equal(ja.ok, false);
      assert.equal(ja.reason, KOKORO_ENGINE_REASON.VOICE_STYLE_MISSING);
    }, { omit: ['voices/jf_alpha.bin'] });
  });

  it('degrades when the voice style file is damaged', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.VOICE_STYLE_INVALID);
    }, { emma: Buffer.alloc(13) });
  });

  it('degrades when ONNX inference throws or returns no waveform', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory({ throwOnRun: true });
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.INFERENCE_FAILED);
      await engine.dispose();
    });
    await withModels(async (dir) => {
      const mock = mockSessionFactory({ outputName: 'none' });
      const engine = engineFor(dir, mock);
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.INVALID_AUDIO_OUTPUT);
      await engine.dispose();
    });
    await withModels(async (dir) => {
      const engine = createKokoroOnnxEngine({
        modelsDir: dir,
        createInferenceSession: async () => { throw new Error('bad model'); },
        createTensor: (type, data, dims) => ({ type, data, dims })
      });
      const result = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.SESSION_CREATE_FAILED);
    });
  });

  it('stop() cancels in-flight inference without throwing', async () => {
    await withModels(async (dir) => {
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      let started;
      const startedPromise = new Promise((resolve) => { started = resolve; });
      const mock = mockSessionFactory({ onRun: async () => { started(); await gate; } });
      const engine = engineFor(dir, mock);
      const pending = engine.synthesize('Hello there, friend.', { locale: 'en' });
      await startedPromise;
      const stopped = engine.stop();
      assert.equal(stopped.ok, false);
      assert.equal(stopped.reason, KOKORO_ENGINE_REASON.CANCELLED);
      assert.equal(stopped.cancelledInFlight, true);
      release();
      const result = await pending;
      assert.equal(result.ok, false);
      assert.equal(result.reason, KOKORO_ENGINE_REASON.CANCELLED);
      // Engine remains usable after a stop.
      const mock2 = mockSessionFactory();
      const again = await engine.synthesize('Hello again.', { locale: 'en' });
      assert.equal(again.ok, true, JSON.stringify(again));
      void mock2;
      await engine.dispose();
    });
  });

  it('dispose() releases the session and is idempotent', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory();
      const engine = engineFor(dir, mock);
      assert.equal((await engine.synthesize('Hello.', { locale: 'en' })).ok, true);
      assert.equal(mock.state.created, 1);
      const first = await engine.dispose();
      assert.equal(first.ok, true);
      assert.equal(first.alreadyDisposed, false);
      assert.equal(mock.state.released, 1);
      const second = await engine.dispose();
      assert.equal(second.ok, true);
      assert.equal(second.alreadyDisposed, true);
      assert.equal(mock.state.released, 1);
      const after = await engine.synthesize('Hello.', { locale: 'en' });
      assert.equal(after.ok, false);
      assert.equal(after.reason, KOKORO_ENGINE_REASON.DISPOSED);
    });
  });

  it('splits long text into chunks within the 510-token context and concatenates PCM', async () => {
    await withModels(async (dir) => {
      const mock = mockSessionFactory({ pcm: fakePcm(240) });
      const engine = engineFor(dir, mock);
      const sentence = 'Breathe in slowly and let the shoulders soften while the room stays quiet around you. ';
      const text = sentence.repeat(30);
      const expected = phonemizeForKokoro(text, { lang: 'en-gb', voice: 'bf_emma' });
      assert.ok(expected.chunks.length > 1);
      const result = await engine.synthesize(text, { locale: 'en' });
      assert.equal(result.ok, true, JSON.stringify(result));
      assert.equal(result.chunkCount, expected.chunks.length);
      assert.equal(mock.calls.length, expected.chunks.length);
      for (const feeds of mock.calls) assert.ok(feeds.input_ids.dims[1] <= 512);
      assert.equal(result.pcm.length, 240 * expected.chunks.length);
      await engine.dispose();
    });
  });

  it('source stays free of kokoro-js and espeak-ng', async () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const source = await fs.readFile(path.join(here, 'kokoroOnnxEngine.js'), 'utf8');
    const imports = [...source.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const spec of imports) {
      assert.ok(!/kokoro-js|espeak/i.test(spec), spec);
    }
    assert.ok(!/require\(/.test(source));
    assert.ok(imports.includes('./kokoroPhonemizer.js'));
    assert.ok(imports.includes('./neuralTtsModelStore.js'));
    assert.ok(imports.includes('../../src/character/yinLipSyncEnvelope.js'));
  });
});
