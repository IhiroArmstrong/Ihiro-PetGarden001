/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NEURAL_TTS_BOOTSTRAP_STATE,
  createNeuralTtsSilentBootstrap
} from './neuralTtsSilentBootstrap.js';

const SECRET_URL = 'https://models.example.invalid/secret-path/model_q8f16.onnx';
const SECRET_PATH = '/Users/someone/Library/Application Support/Samatia/models/tts';

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

async function settle(times = 6) {
  for (let i = 0; i < times; i += 1) await flush();
}

function createFakeTimers() {
  let nextId = 1;
  /** @type {Map<number, { fn: () => void, ms: number }>} */
  const timers = new Map();
  const delays = [];
  return {
    delays,
    pending: () => timers.size,
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, ms });
      delays.push(ms);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    async runNext() {
      const first = timers.entries().next();
      if (first.done) return false;
      const [id, timer] = first.value;
      timers.delete(id);
      timer.fn();
      await settle();
      return true;
    }
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function assertPublicShape(status, expectedState) {
  assert.equal(Object.isFrozen(status), true);
  assert.deepEqual(Object.keys(status).sort(), ['engine', 'license', 'state']);
  assert.equal(status.engine, 'kokoro-82m');
  assert.equal(status.license, 'Apache-2.0');
  assert.ok(['ready', 'preparing', 'offline'].includes(status.state));
  if (expectedState) assert.equal(status.state, expectedState);
  const text = JSON.stringify(status);
  assert.equal(text.includes('http'), false);
  assert.equal(text.includes(SECRET_PATH), false);
  assert.equal(text.includes('Error'), false);
}

describe('neuralTtsSilentBootstrap', () => {
  it('getPublicStatus returns a frozen sanitized object before and after failures', async () => {
    const timers = createFakeTimers();
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false, modelsDir: SECRET_PATH }),
      ensureNeuralTtsModelsReady: async () => {
        throw new Error(`download failed ${SECRET_URL} at ${SECRET_PATH}`);
      },
      maxRetries: 0,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    assertPublicShape(boot.getPublicStatus(), 'offline');
    await boot.start();
    await settle();
    const status = boot.getPublicStatus();
    assertPublicShape(status, 'offline');
    assert.equal(timers.pending(), 0);
    boot.dispose();
  });

  it('already-ready fast path goes straight to ready and never downloads', async () => {
    let ensureCalls = 0;
    const readyPayloads = [];
    const changes = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: true, status: 'ready', modelsDir: SECRET_PATH }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        return { ready: true };
      },
      onReady: (payload) => readyPayloads.push(payload),
      onStatusChange: (status) => changes.push(status)
    });
    await boot.start();
    await boot.start();
    await settle();
    assertPublicShape(boot.getPublicStatus(), 'ready');
    assert.equal(ensureCalls, 0);
    assert.equal(readyPayloads.length, 1);
    assert.equal(readyPayloads[0].ready, true);
    assert.deepEqual(changes.map((s) => s.state), ['ready']);
    for (const s of changes) assertPublicShape(s);
    boot.dispose();
  });

  it('first-time silent download prepares, then becomes ready once even if start repeats', async () => {
    const gate = deferred();
    let ensureCalls = 0;
    let readinessCalls = 0;
    let seenSignal = null;
    const readyPayloads = [];
    const changes = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => {
        readinessCalls += 1;
        return { ready: false, status: 'not_downloaded' };
      },
      ensureNeuralTtsModelsReady: (opts) => {
        ensureCalls += 1;
        seenSignal = opts.signal;
        return gate.promise;
      },
      onReady: (payload) => readyPayloads.push(payload),
      onStatusChange: (status) => changes.push(status.state)
    });
    const first = boot.start();
    await settle();
    assertPublicShape(boot.getPublicStatus(), 'preparing');
    await boot.start();
    await boot.start();
    assert.equal(ensureCalls, 1);
    assert.equal(readinessCalls, 1);
    assert.ok(seenSignal && typeof seenSignal.aborted === 'boolean');
    gate.resolve({ ok: true, ready: true, status: 'ready' });
    await first;
    await settle();
    assertPublicShape(boot.getPublicStatus(), 'ready');
    assert.equal(readyPayloads.length, 1);
    assert.deepEqual(changes, ['preparing', 'ready']);
    await boot.start();
    assert.equal(ensureCalls, 1);
    assert.equal(readyPayloads.length, 1);
    boot.dispose();
  });

  it('failure goes offline and retries with increasing bounded backoff until success', async () => {
    const timers = createFakeTimers();
    let ensureCalls = 0;
    const readyPayloads = [];
    const changes = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        if (ensureCalls < 3) {
          return { ok: false, ready: false, status: 'network_unavailable', reason: SECRET_URL };
        }
        return { ok: true, ready: true };
      },
      onReady: (p) => readyPayloads.push(p),
      onStatusChange: (s) => changes.push(s.state),
      maxRetries: 5,
      baseDelayMs: 1000,
      maxDelayMs: 2500,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    assertPublicShape(boot.getPublicStatus(), 'offline');
    assert.equal(timers.pending(), 1);
    assert.deepEqual(timers.delays, [1000]);

    await timers.runNext();
    assertPublicShape(boot.getPublicStatus(), 'offline');
    assert.deepEqual(timers.delays, [1000, 2000]);

    await timers.runNext();
    assertPublicShape(boot.getPublicStatus(), 'ready');
    assert.equal(ensureCalls, 3);
    assert.equal(readyPayloads.length, 1);
    assert.equal(timers.pending(), 0);
    assert.deepEqual(changes, ['preparing', 'offline', 'preparing', 'offline', 'preparing', 'ready']);
    boot.dispose();
  });

  it('backoff is capped by maxDelayMs and stops after maxRetries', async () => {
    const timers = createFakeTimers();
    let ensureCalls = 0;
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        return { ok: false, ready: false, status: 'network_unavailable' };
      },
      maxRetries: 3,
      baseDelayMs: 1000,
      maxDelayMs: 2500,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    while (await timers.runNext()) {
      // drain
    }
    assertPublicShape(boot.getPublicStatus(), 'offline');
    assert.deepEqual(timers.delays, [1000, 2000, 2500]);
    assert.equal(ensureCalls, 4);
    assert.equal(timers.pending(), 0);
    assert.equal(boot.getDiagnostics().backoffScheduled, false);
    boot.dispose();
  });

  it('manual retry after automatic retries are exhausted can reach ready', async () => {
    const timers = createFakeTimers();
    let ensureCalls = 0;
    let allowSuccess = false;
    const readyPayloads = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        if (!allowSuccess) return { ok: false, ready: false };
        return { ok: true, ready: true };
      },
      onReady: (p) => readyPayloads.push(p),
      maxRetries: 1,
      baseDelayMs: 500,
      maxDelayMs: 5000,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    await timers.runNext();
    assert.equal(timers.pending(), 0);
    assert.equal(ensureCalls, 2);
    assertPublicShape(boot.getPublicStatus(), 'offline');

    allowSuccess = true;
    const pending = boot.retry();
    await settle();
    await pending;
    assertPublicShape(boot.getPublicStatus(), 'ready');
    assert.equal(ensureCalls, 3);
    assert.equal(readyPayloads.length, 1);

    await boot.retry();
    assert.equal(ensureCalls, 3);
    assert.equal(readyPayloads.length, 1);
    boot.dispose();
  });

  it('manual retry cancels a pending backoff timer and resets the retry budget', async () => {
    const timers = createFakeTimers();
    let ensureCalls = 0;
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        return { ok: false, ready: false };
      },
      maxRetries: 2,
      baseDelayMs: 1000,
      maxDelayMs: 8000,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    assert.equal(timers.pending(), 1);
    await boot.retry();
    await settle();
    assert.equal(ensureCalls, 2);
    // Old timer was cancelled; exactly one new backoff is pending, starting again from base delay.
    assert.equal(timers.pending(), 1);
    assert.deepEqual(timers.delays, [1000, 1000]);
    boot.dispose();
    assert.equal(timers.pending(), 0);
  });

  it('retry while preparing does not start a duplicate download', async () => {
    const gate = deferred();
    let ensureCalls = 0;
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: () => {
        ensureCalls += 1;
        return gate.promise;
      }
    });
    void boot.start();
    await settle();
    await boot.retry();
    assert.equal(ensureCalls, 1);
    gate.resolve({ ready: true });
    await settle();
    assertPublicShape(boot.getPublicStatus(), 'ready');
    boot.dispose();
  });

  it('dispose mid-download aborts the signal and suppresses late completion', async () => {
    const gate = deferred();
    let signal = null;
    const readyPayloads = [];
    const changes = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: (opts) => {
        signal = opts.signal;
        return gate.promise;
      },
      onReady: (p) => readyPayloads.push(p),
      onStatusChange: (s) => changes.push(s.state)
    });
    void boot.start();
    await settle();
    assert.equal(boot.getPublicStatus().state, 'preparing');
    assert.equal(signal.aborted, false);
    boot.dispose();
    assert.equal(signal.aborted, true);
    gate.resolve({ ok: true, ready: true });
    await settle();
    assert.equal(readyPayloads.length, 0);
    assert.deepEqual(changes, ['preparing']);
    assert.notEqual(boot.getPublicStatus().state, 'ready');
    await boot.start();
    await boot.retry();
    assert.equal(readyPayloads.length, 0);
  });

  it('dispose clears a pending backoff timer so no retry runs afterwards', async () => {
    const timers = createFakeTimers();
    let ensureCalls = 0;
    const changes = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: false }),
      ensureNeuralTtsModelsReady: async () => {
        ensureCalls += 1;
        return { ready: false };
      },
      onStatusChange: (s) => changes.push(s.state),
      maxRetries: 4,
      baseDelayMs: 100,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    assert.equal(timers.pending(), 1);
    boot.dispose();
    assert.equal(timers.pending(), 0);
    await timers.runNext();
    await settle();
    assert.equal(ensureCalls, 1);
    assert.deepEqual(changes, ['preparing', 'offline']);
  });

  it('throwing or rejecting listeners do not crash the coordinator', async () => {
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const readyPayloads = [];
      const boot = createNeuralTtsSilentBootstrap({
        getModelReadiness: async () => ({ ready: false }),
        ensureNeuralTtsModelsReady: async () => ({ ready: true }),
        onReady: () => {
          readyPayloads.push('called');
          throw new Error('onReady boom');
        },
        onStatusChange: () => {
          throw new Error('status boom');
        }
      });
      const unsubscribe = boot.subscribe(() => Promise.reject(new Error('subscriber boom')));
      boot.subscribe(() => {
        throw new Error('sync subscriber boom');
      });
      await boot.start();
      await settle(10);
      assertPublicShape(boot.getPublicStatus(), 'ready');
      assert.deepEqual(readyPayloads, ['called']);
      unsubscribe();
      boot.dispose();
      await settle(4);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('subscribe only emits sanitized snapshots on change and can unsubscribe', async () => {
    const seen = [];
    const boot = createNeuralTtsSilentBootstrap({
      getModelReadiness: async () => ({ ready: true })
    });
    const off = boot.subscribe((s) => seen.push(s));
    assert.equal(seen.length, 0);
    await boot.start();
    assert.equal(seen.length, 1);
    assertPublicShape(seen[0], 'ready');
    off();
    boot.dispose();
    assert.equal(NEURAL_TTS_BOOTSTRAP_STATE.READY, 'ready');
  });

  it('default store functions are wired without touching the network when models are absent', async () => {
    const timers = createFakeTimers();
    const boot = createNeuralTtsSilentBootstrap({
      storeOptions: { modelsDir: '/nonexistent/samatia-neural-tts-bootstrap-test' },
      maxRetries: 0,
      setTimeout: timers.setTimeout,
      clearTimeout: timers.clearTimeout
    });
    await boot.start();
    await settle();
    // No manifest is supplied, so the store reports not ready and the download
    // fails validation without any network access.
    assertPublicShape(boot.getPublicStatus(), 'offline');
    assert.equal(timers.pending(), 0);
    boot.dispose();
  });
});
