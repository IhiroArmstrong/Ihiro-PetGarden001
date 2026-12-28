/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  attachSystemTtsIpc,
  sanitizeNeuralTtsStatus,
  SYSTEM_TTS_NEURAL_AUDIO_CHANNEL,
  SYSTEM_TTS_NEURAL_STATUS_CHANNEL
} from './systemTtsIpc.js';

function ipcHarness() {
  const handlers = new Map();
  const removed = [];
  const ipcMain = {
    handle(ch, fn) {
      handlers.set(ch, fn);
    },
    removeHandler(ch) {
      removed.push(ch);
      handlers.delete(ch);
    }
  };
  return { handlers, removed, ipcMain };
}

function liveWindow(sent) {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      send: (channel, payload) => sent.push([channel, payload])
    }
  };
}

const LEAK_MARKERS = ['/Users/', '/home/', 'stack', 'Error:', 'secret'];

function assertNoLeak(value) {
  const text = JSON.stringify(value ?? null);
  for (const marker of LEAK_MARKERS) {
    assert.ok(!text.includes(marker), 'leaked ' + marker + ' in ' + text);
  }
}

describe('systemTtsIpc neural channels (Slice 2h)', () => {
  it('exports clear channel constants', () => {
    assert.equal(SYSTEM_TTS_NEURAL_STATUS_CHANNEL, 'desktop:system-tts-neural-status');
    assert.equal(SYSTEM_TTS_NEURAL_AUDIO_CHANNEL, 'desktop:system-tts-neural-audio');
  });

  it('passes deps.neuralEngine through to the provider', async () => {
    const calls = [];
    const neuralEngine = {
      isReady: () => true,
      speak: (request, callbacks) => {
        calls.push(request);
        queueMicrotask(() => callbacks?.onDone?.({ ok: true, phase: 'finished' }));
        return undefined;
      },
      stop: () => true
    };
    const { handlers, ipcMain } = ipcHarness();
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => null, neuralEngine });
    const result = await handlers.get('desktop:system-tts-speak')({}, { locale: 'en-US', text: 'hello' });
    assert.equal(calls.length, 1, 'injected neural engine should receive the utterance');
    assert.equal(calls[0].text, 'hello');
    assert.equal(result.ok, true);
  });

  it('keeps the default provider path when neuralEngine is omitted', async () => {
    const { handlers, ipcMain } = ipcHarness();
    const provider = attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.equal(typeof provider.speak, 'function');
    assert.equal(typeof provider.stop, 'function');
    assert.equal(typeof provider.snapshot, 'function');
    assert.equal(typeof provider.probeGate, 'function');
    const snap = await handlers.get('desktop:system-tts-snapshot')({});
    assert.equal(snap.status, 'idle');
    assert.deepEqual(Object.keys(provider).sort(), ['probeGate', 'snapshot', 'speak', 'stop']);
  });

  it('registers the neural status channel and clears it on re-attach', async () => {
    const { handlers, removed, ipcMain } = ipcHarness();
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.equal(typeof handlers.get(SYSTEM_TTS_NEURAL_STATUS_CHANNEL), 'function');
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.ok(removed.includes(SYSTEM_TTS_NEURAL_STATUS_CHANNEL));
    for (const ch of [
      'desktop:system-tts-gate',
      'desktop:system-tts-speak',
      'desktop:system-tts-stop',
      'desktop:system-tts-snapshot'
    ]) {
      assert.equal(typeof handlers.get(ch), 'function', ch);
    }
  });

  it('returns sanitized ready / preparing / offline status', async () => {
    for (const state of ['ready', 'preparing', 'offline']) {
      const { handlers, ipcMain } = ipcHarness();
      attachSystemTtsIpc({
        ipcMain,
        getMainWindow: () => null,
        getNeuralTtsStatus: async () => ({
          state,
          engine: 'Kokoro-82M',
          license: 'Apache-2.0',
          modelPath: '/Users/me/Library/Application Support/Samatia/models/tts/model.onnx',
          stack: 'Error: boom\n    at /home/box/app.js:1:1',
          secret: 'token'
        })
      });
      const out = await handlers.get(SYSTEM_TTS_NEURAL_STATUS_CHANNEL)({});
      assert.deepEqual(out, { state, engine: 'Kokoro-82M', license: 'Apache-2.0' });
      assert.deepEqual(Object.keys(out).sort(), ['engine', 'license', 'state']);
      assertNoLeak(out);
    }
  });

  it('accepts a synchronous status getter and defaults unsafe labels', async () => {
    const { handlers, ipcMain } = ipcHarness();
    attachSystemTtsIpc({
      ipcMain,
      getMainWindow: () => null,
      getNeuralTtsStatus: () => ({
        state: 'ready',
        engine: '/Users/me/models/kokoro.onnx',
        license: { name: 'Apache-2.0' }
      })
    });
    const out = await handlers.get(SYSTEM_TTS_NEURAL_STATUS_CHANNEL)({});
    assert.deepEqual(out, { state: 'ready', engine: 'Kokoro-82M', license: 'Apache-2.0' });
  });

  it('returns null when the getter is missing, empty, invalid, or throws', async () => {
    const cases = [
      undefined,
      () => null,
      () => undefined,
      async () => null,
      () => ({ state: 'broken', engine: 'Kokoro-82M', license: 'Apache-2.0' }),
      () => ({ state: 'READY' }),
      () => 'ready',
      () => [{ state: 'ready' }],
      () => {
        throw new Error('boom at /Users/me/secret stack');
      },
      async () => {
        throw new Error('async boom at /home/box/secret stack');
      },
      () => Promise.reject(new Error('rejected /Users/me/secret'))
    ];
    for (const getNeuralTtsStatus of cases) {
      const { handlers, ipcMain } = ipcHarness();
      attachSystemTtsIpc({ ipcMain, getMainWindow: () => null, getNeuralTtsStatus });
      const out = await handlers.get(SYSTEM_TTS_NEURAL_STATUS_CHANNEL)({});
      assert.equal(out, null);
      assertNoLeak(out);
    }
  });

  it('sanitizeNeuralTtsStatus whitelists state only', () => {
    assert.equal(sanitizeNeuralTtsStatus(null), null);
    assert.equal(sanitizeNeuralTtsStatus({ state: 'downloading' }), null);
    assert.deepEqual(sanitizeNeuralTtsStatus({ state: 'offline' }), {
      state: 'offline',
      engine: 'Kokoro-82M',
      license: 'Apache-2.0'
    });
  });

  it('emitNeuralAudio pushes to a live window and skips missing or destroyed ones', () => {
    const sent = [];
    const ready = [];
    const { ipcMain } = ipcHarness();
    const provider = attachSystemTtsIpc({
      ipcMain,
      getMainWindow: () => liveWindow(sent),
      onNeuralAudioReady: (emit) => ready.push(emit)
    });
    assert.equal(ready.length, 1);
    assert.equal(ready[0], provider.emitNeuralAudio);
    const payload = { sampleRate: 24000, pcm: [0, 0.1] };
    assert.equal(provider.emitNeuralAudio(payload), true);
    assert.deepEqual(sent, [[SYSTEM_TTS_NEURAL_AUDIO_CHANNEL, payload]]);

    for (const win of [
      null,
      { isDestroyed: () => true, webContents: { isDestroyed: () => false, send() { throw new Error('sent'); } } },
      { isDestroyed: () => false, webContents: null },
      { isDestroyed: () => false, webContents: { isDestroyed: () => true, send() { throw new Error('sent'); } } },
      {
        isDestroyed: () => false,
        webContents: {
          isDestroyed: () => false,
          send() {
            throw new Error('destroyed during send /Users/me');
          }
        }
      }
    ]) {
      const harness = ipcHarness();
      const p = attachSystemTtsIpc({ ipcMain: harness.ipcMain, getMainWindow: () => win });
      assert.doesNotThrow(() => p.emitNeuralAudio({ pcm: [] }));
      assert.equal(p.emitNeuralAudio({ pcm: [] }), false);
    }

    const missingGetter = ipcHarness();
    const p2 = attachSystemTtsIpc({ ipcMain: missingGetter.ipcMain });
    assert.equal(p2.emitNeuralAudio({ pcm: [] }), false);

    const throwingGetter = ipcHarness();
    const p3 = attachSystemTtsIpc({
      ipcMain: throwingGetter.ipcMain,
      getMainWindow: () => {
        throw new Error('window lookup failed');
      }
    });
    assert.equal(p3.emitNeuralAudio({ pcm: [] }), false);
  });

  it('tolerates a throwing onNeuralAudioReady hook', () => {
    const { ipcMain } = ipcHarness();
    assert.doesNotThrow(() =>
      attachSystemTtsIpc({
        ipcMain,
        getMainWindow: () => null,
        onNeuralAudioReady: () => {
          throw new Error('hook failed');
        }
      })
    );
  });
});
