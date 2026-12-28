/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import {
  KOKORO_UTILITY_CLIENT_STATE,
  KOKORO_UTILITY_DEGRADED_REASONS,
  createKokoroUtilityClient
} from './kokoroUtilityClient.js';
import {
  KOKORO_UTILITY_COMMANDS,
  KOKORO_UTILITY_EVENTS,
  computeRmsEnvelope,
  createKokoroUtilityWorkerHandler,
  isKokoroUtilityWorkerEntry,
  normalizeSynthesisResult
} from './kokoroUtilityWorker.js';
import { createTtsProvider } from './ttsProvider.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tick = () => delay(0);

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeChild() {
  return { stdin: { write() {}, destroyed: false }, killed: false };
}

function helperOk(counter) {
  return () => {
    counter.count += 1;
    return {
      child: fakeChild(),
      started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 8 }),
      finished: Promise.resolve({
        ok: true,
        json: { ok: true, phase: 'finished', startLatencyMs: 8, durationMs: 12 }
      })
    };
  };
}

/**
 * In-process fake of an Electron UtilityProcess. By default it bridges to the
 * real worker handler, so the protocol is exercised end to end without Electron.
 */
function createFakeUtilityHost(options = {}) {
  const children = [];
  const forks = [];
  function fork(modulePath, args, forkOptions) {
    forks.push({ modulePath, args, forkOptions });
    if (options.forkThrows) throw new Error('fork failed');
    const child = new EventEmitter();
    child.killed = false;
    child.sent = [];
    const workerPort = new EventEmitter();
    // Electron delivers utility-process messages wrapped as { data }.
    workerPort.postMessage = (msg) => {
      queueMicrotask(() => {
        if (!child.killed) child.emit('message', msg);
      });
    };
    child.postMessage = (msg) => {
      child.sent.push(msg);
      if (child.killed) return;
      if (options.onParentMessage) {
        options.onParentMessage(msg, child);
        return;
      }
      queueMicrotask(() => workerPort.emit('message', { data: msg }));
    };
    child.kill = () => {
      if (child.killed) return;
      child.killed = true;
      queueMicrotask(() => child.emit('exit', options.killExitCode ?? 0));
    };
    child.crash = (code = 1) => {
      child.killed = true;
      child.emit('exit', code);
    };
    if (!options.onParentMessage) {
      child.handler = createKokoroUtilityWorkerHandler({
        port: workerPort,
        engineFactory: options.engineFactory,
        synthesize: options.synthesize,
        engineModulePath: options.engineModulePath
      });
    }
    children.push(child);
    return child;
  }
  return { fork, children, forks };
}

function toneSynthesize(request) {
  const pcm = new Float32Array(2400);
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.sin(i / 10) * 0.5;
  return { pcm, sampleRate: 24000, voiceId: request.voiceId };
}

async function readyClient(hostOptions = {}, clientOptions = {}) {
  const host = createFakeUtilityHost({ synthesize: toneSynthesize, ...hostOptions });
  const client = createKokoroUtilityClient({ forkUtilityProcess: host.fork, ...clientOptions });
  assert.equal(client.isReady(), false);
  await client.notifyModelsReady({ status: 'ready', sha256Verified: true, modelDir: '/models/tts' });
  return { host, client };
}

describe('kokoro utility worker protocol', () => {
  it('does not auto-bootstrap when imported from tests', () => {
    assert.equal(isKokoroUtilityWorkerEntry(), false);
    assert.equal(isKokoroUtilityWorkerEntry({ parentPort: {}, argv: ['node', '/elsewhere.js'] }), false);
  });

  it('computes a deterministic RMS envelope and normalizes engine output', () => {
    const pcm = new Float32Array(1200).fill(0.5);
    const env = computeRmsEnvelope(pcm, 24000, 25);
    assert.equal(env.length, 2);
    assert.ok(Math.abs(env[0] - 0.5) < 1e-6);
    const normalized = normalizeSynthesisResult({ samples: [0, 0.2, -0.2], sampleRate: 24000 });
    assert.equal(normalized.ok, true);
    assert.equal(normalized.pcm.length, 3);
    assert.equal(normalized.durationMs, 0);
    assert.equal(normalizeSynthesisResult(null).ok, false);
    assert.equal(normalizeSynthesisResult({ ok: false, error: 'boom' }).error, 'boom');
  });

  it('degrades init gracefully when the engine module is absent', async () => {
    const port = new EventEmitter();
    const out = [];
    port.postMessage = (m) => out.push(m);
    createKokoroUtilityWorkerHandler({ port, engineModulePath: './definitely-missing-kokoro-engine.js' });
    port.emit('message', { data: { type: KOKORO_UTILITY_COMMANDS.INIT, requestId: 'i1', payload: {} } });
    await delay(20);
    const result = out.find((m) => m.type === KOKORO_UTILITY_EVENTS.INIT_RESULT);
    assert.equal(result.ok, false);
    assert.equal(result.requestId, 'i1');
  });

  it('drops stale synthesis results after stop', async () => {
    const port = new EventEmitter();
    const out = [];
    port.postMessage = (m) => out.push(m);
    const gate = deferred();
    createKokoroUtilityWorkerHandler({
      port,
      synthesize: async () => {
        await gate.promise;
        return { pcm: new Float32Array(10), sampleRate: 24000 };
      }
    });
    port.emit('message', { type: KOKORO_UTILITY_COMMANDS.INIT, requestId: 'i1' });
    await tick();
    port.emit('message', { type: KOKORO_UTILITY_COMMANDS.SPEAK, requestId: 's1', request: { text: 'hello' } });
    await tick();
    port.emit('message', { type: KOKORO_UTILITY_COMMANDS.STOP, requestId: 's1' });
    gate.resolve();
    await delay(5);
    assert.ok(out.some((m) => m.type === KOKORO_UTILITY_EVENTS.SPEAK_CANCELLED && m.requestId === 's1'));
    assert.equal(out.some((m) => m.type === KOKORO_UTILITY_EVENTS.SPEAK_RESULT), false);
  });
});

describe('kokoro utility client · neuralEngine contract', () => {
  it('starts not ready and stays on macos-speech-helper through the real provider', async () => {
    const host = createFakeUtilityHost({ synthesize: toneSynthesize });
    const client = createKokoroUtilityClient({ forkUtilityProcess: host.fork });
    const helper = { count: 0 };
    const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
    assert.equal(client.isReady(), false);
    assert.equal(host.forks.length, 0, 'no worker is forked before models are ready');
    const result = await provider.speak('en-US', 'before download');
    assert.equal(result.ok, true);
    assert.equal(helper.count, 1);
    await client.dispose();
  });

  it('hot-switches after notifyModelsReady and speaks through the neural worker', async () => {
    const { host, client } = await readyClient();
    assert.equal(client.isReady(), true);
    assert.equal(host.forks.length, 1);
    assert.match(host.forks[0].modulePath, /kokoroUtilityWorker\.js$/);
    const helper = { count: 0 };
    const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
    const audioSeen = [];
    const result = await client.speak(
      { text: 'Return to a single breath.', locale: 'en-US', voiceId: 'bf_emma', g2pLocale: 'en-gb' },
      { onAudio: (a) => audioSeen.push(a) }
    );
    assert.equal(result.ok, true);
    assert.equal(result.phase, 'finished');
    assert.equal(result.sampleRate, 24000);
    assert.equal(audioSeen.length, 1);
    assert.equal(audioSeen[0].pcm.length, 2400);
    assert.ok(audioSeen[0].envelope.length > 0);

    const providerResult = await provider.speak('ja-JP', 'ひとつの呼吸に戻りましょう。');
    assert.equal(providerResult.ok, true);
    assert.equal(providerResult.json.engine, 'kokoro-neural');
    assert.equal(helper.count, 0, 'neural path must not touch the helper');
    const speakMsg = host.children[0].sent.find((m) => m.type === 'speak' && m.request.locale === 'ja-JP');
    assert.equal(speakMsg.request.voiceId, 'jf_alpha');
    assert.equal(speakMsg.request.g2pLocale, 'ja');
    await client.dispose();
  });

  it('does not hot-switch when SHA256 verification failed', async () => {
    const host = createFakeUtilityHost({ synthesize: toneSynthesize });
    const client = createKokoroUtilityClient({ forkUtilityProcess: host.fork });
    const status = await client.notifyModelsReady({ status: 'ready', sha256Verified: false });
    assert.equal(status.modelsReady, false);
    assert.equal(client.isReady(), false);
    assert.equal(host.forks.length, 0);
  });

  it('delivers onStart / onDone callbacks and awaits injected playback', async () => {
    const played = [];
    const { client } = await readyClient(
      {},
      {
        playAudio: async (audio) => {
          await delay(5);
          played.push(audio.sampleRate);
        }
      }
    );
    const events = [];
    const result = await client.speak({ text: 'hi' }, {
      onStart: () => events.push('start'),
      onDone: () => events.push('done'),
      onEnd: () => events.push('end')
    });
    assert.equal(result.ok, true);
    assert.deepEqual(played, [24000]);
    assert.deepEqual(events, ['start', 'done', 'end']);
    await client.dispose();
  });

  it('cancels cleanly on stop() and never fires stale onDone', async () => {
    const gate = deferred();
    const { client } = await readyClient({
      synthesize: async () => {
        await gate.promise;
        return toneSynthesize({});
      }
    });
    const helper = { count: 0 };
    const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
    const events = [];
    const speaking = provider.speak('en-US', 'stop me');
    await delay(5);
    const stopping = provider.stop();
    gate.resolve();
    const [speakResult, stopResult] = await Promise.all([speaking, stopping]);
    await delay(10);
    assert.equal(stopResult.phase, 'stopped');
    assert.equal(speakResult.phase, 'stopped');
    assert.equal(helper.count, 0, 'stop() must not fall back to the helper');
    assert.equal(client.isReady(), true, 'a user stop does not degrade the engine');

    const gate2 = deferred();
    let calls = 0;
    const { client: client2 } = await readyClient({
      synthesize: async () => {
        calls += 1;
        await gate2.promise;
        return toneSynthesize({});
      }
    });
    const direct = client2.speak({ text: 'again' }, { onDone: () => events.push('done'), onEnd: () => events.push('end') });
    await delay(5);
    assert.equal(calls, 1);
    client2.stop();
    const directResult = await direct;
    gate2.resolve();
    await delay(10);
    assert.equal(client2.isReady(), true);
    await client2.dispose();
    assert.equal(directResult.phase, 'stopped');
    assert.deepEqual(events, []);
    await client.dispose();
  });

  it('times out a stuck synthesis, degrades, and lets the provider fall back', async () => {
    const { host, client } = await readyClient(
      { synthesize: () => new Promise(() => {}) },
      { timeoutMs: 30 }
    );
    const helper = { count: 0 };
    const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
    const errors = [];
    const result = await client.speak({ text: 'slow' }, { onError: (e) => errors.push(e) });
    assert.equal(result.ok, false);
    assert.equal(result.error, KOKORO_UTILITY_DEGRADED_REASONS.TIMEOUT);
    assert.equal(errors.length, 1);
    assert.equal(client.isReady(), false);
    assert.equal(client.getStatus().state, KOKORO_UTILITY_CLIENT_STATE.DEGRADED);
    assert.equal(host.children[0].killed, true);

    const fallback = await provider.speak('en-US', 'after timeout');
    assert.equal(fallback.ok, true);
    assert.equal(helper.count, 1);

    // Controlled recovery on explicit refresh.
    const refreshed = await client.refreshStatus();
    assert.equal(refreshed.ready, true, 'explicit refresh re-forks and re-inits the worker');
    assert.equal(host.forks.length, 2);
    await client.dispose();
  });

  it('degrades on unexpected worker exit and falls back without unhandled rejection', async () => {
    const gate = deferred();
    const { host, client } = await readyClient({
      synthesize: async () => {
        await gate.promise;
        return toneSynthesize({});
      }
    });
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    try {
      const helper = { count: 0 };
      const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
      const speaking = provider.speak('en-US', 'crash me');
      await delay(5);
      host.children[0].crash(139);
      const result = await speaking;
      assert.equal(result.ok, true, 'provider falls back to helper and finishes');
      assert.equal(helper.count, 1);
      assert.equal(client.isReady(), false);
      assert.equal(client.getStatus().degradedReason, KOKORO_UTILITY_DEGRADED_REASONS.WORKER_EXIT);
      assert.equal(client.getStatus().workerAlive, false);
      await delay(5);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
      gate.resolve();
    }

    const recovered = await client.notifyModelsReady({ status: 'ready', sha256Verified: true });
    assert.equal(recovered.ready, true, 'explicit notifyModelsReady re-forks after a crash');
    assert.equal(host.forks.length, 2);
    await client.dispose();
  });

  it('trips the crash-loop guard after repeated failures', async () => {
    const host = createFakeUtilityHost({ forkThrows: true });
    const client = createKokoroUtilityClient({ forkUtilityProcess: host.fork, maxConsecutiveFailures: 2 });
    await client.notifyModelsReady(true);
    assert.equal(client.isReady(), false);
    await client.refreshStatus();
    assert.equal(client.getStatus().crashLoop, true);
    assert.equal(client.getStatus().degradedReason, KOKORO_UTILITY_DEGRADED_REASONS.CRASH_LOOP);
    const forksBefore = host.forks.length;
    await client.notifyModelsReady(true);
    assert.equal(host.forks.length, forksBefore, 'no further forks once the guard trips');
    assert.equal(client.isReady(), false);
  });

  it('falls back when the worker reports a synthesis error', async () => {
    const { client } = await readyClient({
      synthesize: async () => {
        throw new Error('onnx exploded');
      }
    });
    const helper = { count: 0 };
    const provider = createTtsProvider({ startSpeak: helperOk(helper), neuralEngine: client });
    const result = await provider.speak('en-US', 'bad synth');
    assert.equal(result.ok, true);
    assert.equal(helper.count, 1);
    assert.equal(client.isReady(), true, 'a single synthesis error does not kill the worker');
    await client.dispose();
  });

  it('supports a parent-side fake that speaks the protocol directly', async () => {
    const host = createFakeUtilityHost({
      onParentMessage: (msg, child) => {
        if (msg.type === 'init') {
          queueMicrotask(() => child.emit('message', { type: 'init-result', requestId: msg.requestId, ok: true }));
        }
        if (msg.type === 'speak') {
          queueMicrotask(() => {
            child.emit('message', { type: 'speak-start', requestId: msg.requestId });
            child.emit('message', {
              type: 'speak-result',
              requestId: msg.requestId,
              pcm: new Float32Array(4),
              sampleRate: 24000,
              durationMs: 1
            });
          });
        }
      }
    });
    const client = createKokoroUtilityClient({ forkUtilityProcess: host.fork });
    await client.notifyModelsReady('ready');
    assert.equal(client.isReady(), true);
    const result = await client.speak({ text: 'direct' });
    assert.equal(result.ok, true);
    await client.dispose();
  });

  it('dispose() shuts the worker down, clears timers and settles pending speech', async () => {
    const { host, client } = await readyClient({ synthesize: () => new Promise(() => {}) }, { timeoutMs: 5000 });
    const pending = client.speak({ text: 'pending' });
    await delay(5);
    await client.dispose();
    const result = await pending;
    assert.equal(result.ok, false);
    assert.equal(result.phase, 'error');
    assert.equal(host.children[0].killed, true);
    assert.equal(client.isReady(), false);
    assert.equal(client.getStatus().state, KOKORO_UTILITY_CLIENT_STATE.DISPOSED);
    const after = await client.speak({ text: 'after dispose' });
    assert.equal(after.ok, false);
    await client.dispose();
  });

  it('isReady() and stop() never throw, even with a hostile fork', async () => {
    const client = createKokoroUtilityClient({
      forkUtilityProcess: () => {
        throw new Error('no electron');
      }
    });
    const status = await client.notifyModelsReady(true);
    assert.equal(status.ready, false);
    assert.equal(client.isReady(), false);
    assert.doesNotThrow(() => client.stop());
    assert.equal(client.getStatus().degradedReason, KOKORO_UTILITY_DEGRADED_REASONS.FORK_FAILED);
  });
});
