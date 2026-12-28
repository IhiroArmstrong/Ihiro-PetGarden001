/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M desktop main-process wiring guards.
 *
 * Covers the thin assembly module `systemTts/createDesktopNeuralTtsRuntime.js`
 * (hot-switch, graceful fallback, quit cleanup) and the `main.js` wiring.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createDesktopNeuralTtsRuntime,
  toNeuralPcmFloat32
} from './systemTts/createDesktopNeuralTtsRuntime.js';
import { createTtsProvider } from './systemTts/ttsProvider.js';
import { attachSystemTtsIpc } from './systemTts/systemTtsIpc.js';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));
const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');

const tick = () => new Promise((resolve) => setImmediate(resolve));

/** Fake utility-process client following the kokoroUtilityClient contract. */
function createFakeHost({ failInit = false, throwOnCreate = false } = {}) {
  if (throwOnCreate) throw new Error('utilityProcess unavailable');
  const host = {
    options: null,
    ready: false,
    disposed: false,
    stopped: 0,
    notifyCalls: [],
    speakCalls: [],
    isReady: () => host.ready && !host.disposed,
    getStatus: () => ({
      ready: host.isReady(),
      state: host.disposed ? 'disposed' : host.ready ? 'ready' : failInit ? 'degraded' : 'idle',
      crashLoop: false
    }),
    async notifyModelsReady(info) {
      host.notifyCalls.push(info);
      if (!failInit) host.ready = true;
      return host.getStatus();
    },
    speak(request, callbacks = {}) {
      host.speakCalls.push(request);
      const pcm = new Float32Array([0, 0.25, -0.5, 0.1]);
      host.options?.playAudio?.(
        { pcm, sampleRate: 24000, envelope: [0.01, 0.3, 0.12], envelopeWindowMs: 25, durationMs: 40 },
        { request }
      );
      callbacks.onDone?.({ ok: true });
      return Promise.resolve({ ok: true, phase: 'finished', engine: 'kokoro-neural' });
    },
    stop() {
      host.stopped += 1;
      return { ok: true, phase: 'stopped' };
    },
    async dispose() {
      host.disposed = true;
      host.ready = false;
    }
  };
  return host;
}

function hostFactory(config = {}) {
  const created = [];
  const factory = (options) => {
    const host = createFakeHost(config);
    host.options = options;
    created.push(host);
    return host;
  };
  factory.created = created;
  return factory;
}

function helperSpeak() {
  const calls = [];
  const startSpeak = () => {
    calls.push(true);
    return {
      child: { stdin: { write() {}, destroyed: false }, killed: false },
      started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 5 }),
      finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
    };
  };
  return { calls, startSpeak };
}

describe('createDesktopNeuralTtsRuntime hot-switch', () => {
  it('starts preparing, falls back to macos-speech-helper, then hot-switches to Kokoro', async () => {
    let releaseDownload;
    const downloadGate = new Promise((resolve) => {
      releaseDownload = resolve;
    });
    let ensureSignal = null;
    const hosts = hostFactory();
    const emitted = [];
    const runtime = createDesktopNeuralTtsRuntime({
      modelsDir: '/tmp/samatia-test/models/tts',
      createWorkerHost: hosts,
      createModelStore: () => ({
        getModelReadiness: async (o) => {
          assert.equal(o.modelsDir, '/tmp/samatia-test/models/tts');
          return { ready: false, status: 'not_downloaded' };
        },
        ensureNeuralTtsModelsReady: async (o) => {
          ensureSignal = o.signal;
          await downloadGate;
          return { ready: true, status: 'ready', modelsDir: o.modelsDir };
        }
      })
    });

    assert.equal(runtime.getNeuralTtsStatus().state, 'preparing');
    assert.equal(runtime.neuralEngine.isReady(), false);

    const helper = helperSpeak();
    const provider = createTtsProvider({ neuralEngine: runtime.neuralEngine, startSpeak: helper.startSpeak });

    const started = runtime.start();
    await tick();
    await tick();
    assert.equal(runtime.getNeuralTtsStatus().state, 'preparing');
    assert.ok(ensureSignal, 'bootstrap passes an AbortSignal to the model store');
    assert.equal(runtime.neuralEngine.isReady(), false);

    const before = await provider.speak('en-US', 'Hello');
    assert.equal(before.ok, true);
    assert.equal(helper.calls.length, 1, 'not ready -> macos-speech-helper');
    assert.equal(hosts.created[0].speakCalls.length, 0);

    runtime.bindEmitNeuralAudio((payload) => {
      emitted.push(payload);
      return true;
    });

    releaseDownload();
    await started;
    await tick();
    await tick();

    assert.equal(hosts.created[0].notifyCalls.length, 1);
    assert.equal(hosts.created[0].notifyCalls[0].modelsDir, '/tmp/samatia-test/models/tts');
    assert.deepEqual(runtime.getNeuralTtsStatus(), {
      state: 'ready',
      engine: 'Kokoro-82M',
      license: 'Apache-2.0'
    });
    assert.equal(runtime.neuralEngine.isReady(), true);

    const after = await provider.speak('en-US', 'Hello again');
    assert.equal(after.ok, true);
    assert.equal(helper.calls.length, 1, 'ready -> Kokoro, helper not used');
    assert.equal(hosts.created[0].speakCalls.length, 1);
    assert.equal(hosts.created[0].speakCalls[0].voiceId, 'bf_emma');

    assert.equal(emitted.length, 1);
    const payload = emitted[0];
    assert.equal(payload.sampleRate, 24000);
    assert.ok(payload.pcm instanceof Float32Array);
    assert.equal(payload.pcm.length, 4);
    assert.deepEqual(payload.rmsEnvelope, [0.01, 0.3, 0.12]);
    assert.equal(typeof payload.utteranceId, 'string');
    assert.equal(payload.done, true);
    assert.equal(payload.cancelled, false);

    runtime.dispose();
  });

  it('already verified models become ready without downloading', async () => {
    const hosts = hostFactory();
    let downloads = 0;
    const runtime = createDesktopNeuralTtsRuntime({
      modelsDir: '/tmp/x/models/tts',
      createWorkerHost: hosts,
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: true, status: 'ready' }),
        ensureNeuralTtsModelsReady: async () => {
          downloads += 1;
          return { ready: true };
        }
      })
    });
    await runtime.start();
    await tick();
    assert.equal(downloads, 0);
    assert.equal(runtime.getNeuralTtsStatus().state, 'ready');
    runtime.dispose();
  });

  it('bindEmitNeuralAudio plugs into attachSystemTtsIpc onNeuralAudioReady', async () => {
    const handlers = new Map();
    const sent = [];
    const win = {
      isDestroyed: () => false,
      webContents: { isDestroyed: () => false, send: (channel, payload) => sent.push([channel, payload]) }
    };
    const hosts = hostFactory();
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hosts,
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: true }),
        ensureNeuralTtsModelsReady: async () => ({ ready: true })
      })
    });
    attachSystemTtsIpc({
      ipcMain: { handle: (ch, fn) => handlers.set(ch, fn), removeHandler: (ch) => handlers.delete(ch) },
      getMainWindow: () => win,
      neuralEngine: runtime.neuralEngine,
      getNeuralTtsStatus: runtime.getNeuralTtsStatus,
      onNeuralAudioReady: runtime.bindEmitNeuralAudio
    });
    await runtime.start();
    await tick();
    const status = await handlers.get('desktop:system-tts-neural-status')({});
    assert.deepEqual(status, { state: 'ready', engine: 'Kokoro-82M', license: 'Apache-2.0' });
    await handlers.get('desktop:system-tts-speak')({}, { locale: 'ja-JP', text: 'こんにちは' });
    const audio = sent.filter(([ch]) => ch === 'desktop:system-tts-neural-audio');
    assert.equal(audio.length, 1);
    assert.equal(audio[0][1].sampleRate, 24000);
    assert.equal(hosts.created[0].speakCalls[0].voiceId, 'jf_alpha');
    runtime.dispose();
  });
});

describe('createDesktopNeuralTtsRuntime graceful fallback', () => {
  it('offline download failure reports offline and keeps the system voice', async () => {
    const hosts = hostFactory();
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hosts,
      bootstrapOptions: { maxRetries: 0 },
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: false }),
        ensureNeuralTtsModelsReady: async () => {
          throw new Error('offline');
        }
      })
    });
    await runtime.start();
    assert.equal(runtime.getNeuralTtsStatus().state, 'offline');
    assert.equal(runtime.neuralEngine.isReady(), false);
    assert.equal(hosts.created[0].notifyCalls.length, 0);
    const helper = helperSpeak();
    const provider = createTtsProvider({ neuralEngine: runtime.neuralEngine, startSpeak: helper.startSpeak });
    const result = await provider.speak('en-US', 'Hi');
    assert.equal(result.ok, true);
    assert.equal(helper.calls.length, 1);
    runtime.dispose();
  });

  it('worker init failure (e.g. missing onnxruntime-node) reports offline and falls back', async () => {
    const hosts = hostFactory({ failInit: true });
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hosts,
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: true }),
        ensureNeuralTtsModelsReady: async () => ({ ready: true })
      })
    });
    await runtime.start();
    await tick();
    assert.equal(runtime.getNeuralTtsStatus().state, 'offline');
    assert.equal(runtime.neuralEngine.isReady(), false);
    const direct = await runtime.neuralEngine.speak({ text: 'x', locale: 'en-US' });
    assert.equal(direct.ok, false);
    assert.equal(direct.fallback, true);
    const helper = helperSpeak();
    const provider = createTtsProvider({ neuralEngine: runtime.neuralEngine, startSpeak: helper.startSpeak });
    await provider.speak('en-US', 'Hi');
    assert.equal(helper.calls.length, 1);
    runtime.dispose();
  });

  it('worker host creation throwing never escapes', async () => {
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hostFactory({ throwOnCreate: true }),
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: true }),
        ensureNeuralTtsModelsReady: async () => ({ ready: true })
      })
    });
    await runtime.start();
    await tick();
    assert.equal(runtime.neuralEngine.isReady(), false);
    assert.equal(runtime.getNeuralTtsStatus().state, 'offline');
    runtime.neuralEngine.stop();
    runtime.dispose();
  });

  it('bootstrap factory throwing never escapes', async () => {
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hostFactory(),
      createBootstrap: () => {
        throw new Error('boom');
      }
    });
    const status = await runtime.start();
    assert.equal(status.state, 'offline');
    assert.equal(runtime.neuralEngine.isReady(), false);
    runtime.dispose();
  });

  it('normalizes PCM shapes', () => {
    assert.ok(toNeuralPcmFloat32(new Float32Array([1])) instanceof Float32Array);
    assert.deepEqual([...toNeuralPcmFloat32([0.5, 'x'])], [0.5, 0]);
    const bytes = new Uint8Array(new Float32Array([0.25]).buffer);
    assert.deepEqual([...toNeuralPcmFloat32(bytes)], [0.25]);
    assert.equal(toNeuralPcmFloat32(null), null);
  });
});

describe('createDesktopNeuralTtsRuntime dispose', () => {
  it('aborts the in-flight download, releases the worker and is idempotent', async () => {
    let seenSignal = null;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const hosts = hostFactory();
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: hosts,
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: false }),
        ensureNeuralTtsModelsReady: async (o) => {
          seenSignal = o.signal;
          await gate;
          return { ready: false, status: 'aborted' };
        }
      })
    });
    const started = runtime.start();
    await tick();
    await tick();
    assert.ok(seenSignal);
    assert.equal(seenSignal.aborted, false);
    assert.equal(runtime.getAbortSignal().aborted, false);

    runtime.dispose();
    assert.equal(seenSignal.aborted, true);
    assert.equal(runtime.getAbortSignal().aborted, true);
    assert.equal(hosts.created[0].disposed, true);
    assert.equal(hosts.created[0].stopped, 1);
    assert.doesNotThrow(() => runtime.dispose());
    release();
    await started;
    await tick();
    assert.equal(runtime.getNeuralTtsStatus().state, 'offline');
    assert.equal(runtime.neuralEngine.isReady(), false);
    assert.equal(hosts.created[0].notifyCalls.length, 0, 'late completion after dispose is ignored');
  });

  it('dispose tolerates a worker whose dispose throws', async () => {
    const runtime = createDesktopNeuralTtsRuntime({
      createWorkerHost: () => ({
        isReady: () => false,
        stop() {
          throw new Error('stop failed');
        },
        dispose() {
          throw new Error('dispose failed');
        }
      }),
      createModelStore: () => ({
        getModelReadiness: async () => ({ ready: false }),
        ensureNeuralTtsModelsReady: async () => ({ ready: false })
      }),
      bootstrapOptions: { maxRetries: 0 }
    });
    await runtime.start();
    assert.doesNotThrow(() => runtime.dispose());
  });
});

describe('main.js neural TTS wiring guard', () => {
  it('creates the runtime with the userData models/tts path on the product path only', () => {
    assert.match(mainSrc, /import \{ createDesktopNeuralTtsRuntime \} from '\.\/systemTts\/createDesktopNeuralTtsRuntime\.js'/);
    assert.match(
      mainSrc,
      /createDesktopNeuralTtsRuntime\(\{\s*modelsDir: path\.join\(app\.getPath\('userData'\), 'models', 'tts'\)/
    );
    const probeBlock = mainSrc.slice(mainSrc.indexOf('if (isSystemTtsProbeMode())'), mainSrc.indexOf('if (isVoiceInputProbeMode())'));
    assert.doesNotMatch(probeBlock, /createDesktopNeuralTtsRuntime/);
  });

  it('passes neuralEngine, getNeuralTtsStatus and onNeuralAudioReady to attachSystemTtsIpc', () => {
    const idx = mainSrc.indexOf('neuralEngine: neuralTtsRuntime.neuralEngine');
    assert.ok(idx > 0);
    const callStart = mainSrc.lastIndexOf('attachSystemTtsIpc({', idx);
    const call = mainSrc.slice(callStart, idx + 400);
    assert.match(call, /getNeuralTtsStatus: neuralTtsRuntime\.getNeuralTtsStatus/);
    assert.match(call, /onNeuralAudioReady: neuralTtsRuntime\.bindEmitNeuralAudio/);
    assert.match(mainSrc, /runtimeToStart\.start\(\)\)\.catch\(\(\) => \{\}\)/);
  });

  it('disposes the runtime on before-quit', () => {
    const quit = mainSrc.slice(mainSrc.indexOf("app.on('before-quit'"));
    const body = quit.slice(0, quit.indexOf('});'));
    assert.match(body, /neuralTtsRuntime\?\.dispose\?\.\(\)/);
  });
});
