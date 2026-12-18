/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-S regression: desktop speech / TTS providers + L1 embedding hold lifecycle.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { register } from 'node:module';
import { describe, it } from 'node:test';

// node-llama-cpp is not installed on every machine; route it to an in-memory stub.
register('./desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.loader.mjs', import.meta.url);

import { createSpeechProvider } from './voiceInput/speechProvider.js';
import { createTtsProvider } from './systemTts/ttsProvider.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const gateOk = async () => ({ ok: true, gatePassed: true, json: { ok: true } });

function fakeChild() {
  const child = new EventEmitter();
  child.killed = false;
  child.writes = [];
  child.stdin = {
    destroyed: false,
    write(v) {
      child.writes.push(v);
    },
    end() {}
  };
  return child;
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

describe('speechProvider lifecycle boundaries (wave 11-S)', () => {
  it('spawns only one helper when start is requested twice concurrently', async () => {
    let spawned = 0;
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => {
        await tick();
        return gateOk();
      },
      transcribeStarter: () => {
        spawned += 1;
        return { child: fakeChild(), finished: new Promise(() => {}) };
      }
    });
    const results = await Promise.all([provider.startListening(), provider.startListening()]);
    assert.equal(spawned, 1);
    assert.equal(results.filter((r) => r.ok).length, 1);
  });

  it('does not start a new helper while the previous one is transcribing', async () => {
    let spawned = 0;
    const pending = deferred();
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: gateOk,
      transcribeStarter: () => {
        spawned += 1;
        return { child: fakeChild(), finished: pending.promise };
      }
    });
    await provider.startListening();
    const stopping = provider.stopListening();
    const again = await provider.startListening();
    assert.equal(again.ok, false);
    assert.equal(spawned, 1);
    pending.resolve({ ok: true, json: { ok: true, transcript: 'hi' } });
    assert.equal((await stopping).ok, true);
  });

  it('settles to error instead of throwing when the stop write hits EPIPE', async () => {
    const child = fakeChild();
    child.stdin.write = () => {
      throw Object.assign(new Error('EPIPE'), { code: 'EPIPE' });
    };
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: gateOk,
      transcribeStarter: () => ({
        child,
        finished: Promise.resolve({ ok: true, json: { ok: true, transcript: 'kept' } })
      })
    });
    await provider.startListening();
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'kept');
    assert.notEqual(provider.snapshot().status, 'transcribing');
  });

  it('settles to error when the helper result rejects', async () => {
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: gateOk,
      transcribeStarter: () => ({ child: fakeChild(), finished: Promise.reject(new Error('boom')) })
    });
    await provider.startListening();
    const stop = await provider.stopListening();
    assert.equal(stop.ok, false);
    assert.equal(stop.status, 'error');
    assert.equal(provider.snapshot().status, 'error');
  });

  it('does not leak an unhandled rejection when the helper fails while listening', async () => {
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    try {
      const provider = createSpeechProvider({
        platform: 'darwin',
        gateRunner: gateOk,
        transcribeStarter: () => ({ child: fakeChild(), finished: Promise.reject(new Error('early')) })
      });
      await provider.startListening();
      await tick();
      await tick();
      assert.equal(unhandled.length, 0);
      const stop = await provider.stopListening();
      assert.equal(stop.ok, false);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('returns a visible error when the gate runner throws, and allows retry', async () => {
    let calls = 0;
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => {
        calls += 1;
        if (calls === 1) throw new Error('gate exploded');
        return gateOk();
      },
      transcribeStarter: () => ({
        child: fakeChild(),
        finished: Promise.resolve({ ok: true, json: { ok: true, transcript: 'ok' } })
      })
    });
    const first = await provider.startListening();
    assert.equal(first.ok, false);
    assert.equal(first.status, 'error');
    const second = await provider.startListening();
    assert.equal(second.ok, true);
  });

  it('returns a visible error when the transcribe starter throws', async () => {
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: gateOk,
      transcribeStarter: () => {
        throw new Error('spawn failed');
      }
    });
    const start = await provider.startListening();
    assert.equal(start.ok, false);
    assert.equal(start.status, 'error');
  });
});

describe('ttsProvider lifecycle boundaries (wave 11-S)', () => {
  it('a superseded utterance finishing late does not clear the newer one', async () => {
    let n = 0;
    const first = deferred();
    const stops = [];
    const provider = createTtsProvider({
      startSpeak: () => {
        n += 1;
        if (n === 1) {
          return { child: fakeChild(), started: Promise.resolve({ phase: 'started' }), finished: first.promise };
        }
        return { child: fakeChild(), started: Promise.resolve({ phase: 'started' }), finished: new Promise(() => {}) };
      },
      stopSpeak: (child) => {
        stops.push(child);
        return true;
      }
    });
    const firstSpeak = provider.speak('en-US', 'first');
    await tick();
    void provider.speak('en-US', 'second');
    await tick();
    first.resolve({ ok: false, json: { ok: false, phase: 'stopped' } });
    const firstResult = await firstSpeak;
    await tick();
    assert.equal(firstResult.superseded, true);
    assert.equal(provider.snapshot().status, 'speaking');
    void provider.stop();
    await tick();
    assert.equal(stops.length, 2, 'stop reaches the second utterance');
  });

  it('stop does not throw when stopping the helper hits EPIPE', async () => {
    const fin = deferred();
    const provider = createTtsProvider({
      startSpeak: () => ({ child: fakeChild(), started: Promise.resolve({ phase: 'started' }), finished: fin.promise }),
      stopSpeak: () => {
        throw Object.assign(new Error('EPIPE'), { code: 'EPIPE' });
      }
    });
    void provider.speak('en-US', 'x');
    await tick();
    fin.resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    const stopped = await provider.stop();
    assert.equal(stopped.ok, true);
    assert.equal(provider.snapshot().status, 'done');
  });

  it('interrupting does not throw when stopping the previous helper fails', async () => {
    let n = 0;
    const provider = createTtsProvider({
      startSpeak: () => {
        n += 1;
        return {
          child: fakeChild(),
          started: Promise.resolve({ phase: 'started' }),
          finished: n === 1 ? new Promise(() => {}) : Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
        };
      },
      stopSpeak: () => {
        throw new Error('EPIPE');
      }
    });
    void provider.speak('en-US', 'first');
    await tick();
    const second = await provider.speak('en-US', 'second');
    assert.equal(second.ok, true);
  });

  it('settles to error when the started signal rejects', async () => {
    const provider = createTtsProvider({
      startSpeak: () => ({
        child: fakeChild(),
        started: Promise.reject(new Error('startfail')),
        finished: Promise.resolve({ ok: false, json: {} })
      }),
      stopSpeak: () => true
    });
    const result = await provider.speak('en-US', 'x');
    assert.equal(result.ok, false);
    assert.notEqual(provider.snapshot().status, 'speaking');
  });

  it('settles to error when starting the helper throws', async () => {
    const provider = createTtsProvider({
      startSpeak: () => {
        throw new Error('spawn failed');
      },
      stopSpeak: () => true
    });
    const result = await provider.speak('en-US', 'x');
    assert.equal(result.ok, false);
    assert.equal(provider.snapshot().status, 'error');
  });
});

describe('l1EmbeddingHold lifecycle boundaries (wave 11-S)', () => {
  function installLlamaMock(state) {
    const model = {
      disposed: 0,
      async createEmbeddingContext() {
        if (state.contextThrows) throw new Error('context_failed');
        return {
          disposed: 0,
          async dispose() {
            this.disposed += 1;
          },
          async getEmbeddingFor() {
            if (state.embedThrows) throw new Error('embed_failed');
            await tick();
            return { vector: [1, 0, 0] };
          }
        };
      },
      async dispose() {
        this.disposed += 1;
      }
    };
    const llama = {
      disposed: 0,
      async loadModel() {
        if (state.loadThrows) throw new Error('load_failed');
        return model;
      },
      async dispose() {
        this.disposed += 1;
      }
    };
    state.model = model;
    state.llama = llama;
    globalThis.__ftFakeLlama = llama;
  }

  it('releases model resources when precompute fails, and disposes idempotently', async () => {
    const state = { embedThrows: true };
    installLlamaMock(state);
    const { loadEmbeddingHold } = await import('./companion/l1EmbeddingHold.js');
    await assert.rejects(() => loadEmbeddingHold({ modelPath: '/fake.gguf', env: {} }), /embed_failed/);
    assert.equal(state.model.disposed, 1, 'model released after failed load');
    assert.equal(state.llama.disposed, 1, 'llama released after failed load');

    state.embedThrows = false;
    const hold = await loadEmbeddingHold({ modelPath: '/fake.gguf', env: {} });
    const [a, b] = [hold.dispose(), hold.dispose()];
    await Promise.all([a, b]);
    await hold.dispose();
    assert.equal(state.model.disposed, 2);
    assert.equal(state.llama.disposed, 2);
    await assert.rejects(() => hold.embedText('after dispose'), /embedding_session_disposed/);
    await assert.rejects(() => hold.classifyUserText('after dispose'), /embedding_session_disposed/);
  });

  it('releases the llama instance when the model fails to load', async () => {
    const state = { loadThrows: true };
    installLlamaMock(state);
    const { loadEmbeddingHold } = await import('./companion/l1EmbeddingHold.js');
    await assert.rejects(() => loadEmbeddingHold({ modelPath: '/fake.gguf', env: {} }), /load_failed/);
    assert.equal(state.llama.disposed, 1);
  });
});
