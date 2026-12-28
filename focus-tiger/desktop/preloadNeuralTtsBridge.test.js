/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M neural TTS · Slice 2i: preload neural voice bridge.
 * Offline; the sandboxed preload is evaluated with a mocked `electron`.
 * Covers getNeuralTtsStatus / onNeuralTtsAudio channel mapping, payload
 * passthrough, unsubscribe, non-function callbacks and the existing
 * probe / product gate isolation.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const preloadSrc = readFileSync(join(here, 'preload.js'), 'utf8');

const STATUS_CHANNEL = 'desktop:system-tts-neural-status';
const AUDIO_CHANNEL = 'desktop:system-tts-neural-audio';
const PROBE_FLAG = 'desktop:system-tts-probe-allowed';
const PRODUCT_FLAG = 'desktop:system-tts-product-allowed';

/**
 * @param {Record<string, unknown>} [flags]
 * @param {{ statusResult?: unknown, statusReject?: boolean }} [opts]
 */
function loadPreload(flags = {}, opts = {}) {
  const invokes = [];
  /** @type {{ channel: string, fn: Function }[]} */
  const listeners = [];
  let api = null;
  const electron = {
    contextBridge: {
      exposeInMainWorld(_name, value) {
        api = value;
      }
    },
    ipcRenderer: {
      sendSync(channel) {
        return flags[channel];
      },
      invoke(channel, ...args) {
        invokes.push({ channel, args });
        if (channel === STATUS_CHANNEL && opts.statusReject) {
          return Promise.reject(new Error('no handler'));
        }
        if (channel === STATUS_CHANNEL && 'statusResult' in opts) {
          return Promise.resolve(opts.statusResult);
        }
        return Promise.resolve({ channel, args });
      },
      on(channel, fn) {
        listeners.push({ channel, fn });
      },
      removeListener(channel, fn) {
        const idx = listeners.findIndex((l) => l.channel === channel && l.fn === fn);
        if (idx >= 0) listeners.splice(idx, 1);
      }
    }
  };
  new Function('require', preloadSrc)((id) => {
    assert.equal(id, 'electron');
    return electron;
  });
  return { api, invokes, listeners };
}

const productOnly = { [PRODUCT_FLAG]: true };
const probeOnly = { [PROBE_FLAG]: true };

describe('preload neural TTS status bridge', () => {
  it('getNeuralTtsStatus invokes desktop:system-tts-neural-status and passes the result through', async () => {
    const status = { state: 'ready', engine: 'Kokoro-82M', license: 'Apache-2.0' };
    const p = loadPreload(productOnly, { statusResult: status });
    assert.equal(typeof p.api.systemTts.getNeuralTtsStatus, 'function');
    const got = await p.api.systemTts.getNeuralTtsStatus();
    assert.deepEqual(got, status);
    assert.deepEqual(p.invokes, [{ channel: STATUS_CHANNEL, args: [] }]);
  });

  it('passes a null status (main process not ready or Slice 2h absent) through unchanged', async () => {
    const p = loadPreload(productOnly, { statusResult: null });
    assert.equal(await p.api.systemTts.getNeuralTtsStatus(), null);
  });

  it('is exposed on the probe bridge too when only the probe flag is true', async () => {
    const status = { state: 'preparing', engine: 'Kokoro-82M', license: 'Apache-2.0' };
    const p = loadPreload(probeOnly, { statusResult: status });
    assert.deepEqual(await p.api.systemTtsProbe.getNeuralTtsStatus(), status);
    assert.equal('systemTts' in p.api, false);
  });
});

describe('preload neural TTS audio subscription', () => {
  it('subscribes to desktop:system-tts-neural-audio and forwards only the payload', () => {
    const p = loadPreload(productOnly);
    const got = [];
    p.api.systemTts.onNeuralTtsAudio((payload) => got.push(payload));
    assert.equal(p.listeners.length, 1);
    assert.equal(p.listeners[0].channel, AUDIO_CHANNEL);
    const pcm = { sampleRate: 24000, pcm: [0.1, -0.2], envelope: [0.3] };
    p.listeners[0].fn({ sender: 'electron-event' }, pcm);
    assert.deepEqual(got, [pcm]);
  });

  it('returns an unsubscribe that removes only its own listener and is idempotent', () => {
    const p = loadPreload(productOnly);
    const a = [];
    const b = [];
    const offA = p.api.systemTts.onNeuralTtsAudio((v) => a.push(v));
    p.api.systemTts.onNeuralTtsAudio((v) => b.push(v));
    assert.equal(typeof offA, 'function');
    assert.equal(p.listeners.length, 2);
    offA();
    offA();
    assert.equal(p.listeners.length, 1);
    for (const l of p.listeners) l.fn({}, 'second');
    assert.deepEqual(a, []);
    assert.deepEqual(b, ['second']);
  });

  it('returns a no-op unsubscribe and registers nothing for non-function callbacks', () => {
    for (const flags of [productOnly, probeOnly]) {
      const p = loadPreload(flags);
      const bridge = p.api.systemTts || p.api.systemTtsProbe;
      for (const bad of [undefined, null, 'fn', 42, {}, []]) {
        const off = bridge.onNeuralTtsAudio(bad);
        assert.equal(typeof off, 'function');
        assert.doesNotThrow(() => off());
      }
      assert.equal(p.listeners.length, 0);
    }
  });
});

describe('preload neural TTS gate isolation', () => {
  it('keeps both neural methods unreachable when the TTS flags are off or not strictly true', () => {
    for (const flags of [
      {},
      { [PROBE_FLAG]: false, [PRODUCT_FLAG]: false },
      { [PROBE_FLAG]: 'true', [PRODUCT_FLAG]: 'true' },
      { [PROBE_FLAG]: 1, [PRODUCT_FLAG]: 1 },
      { 'desktop:companion-allowed': true, 'desktop:voice-input-product-allowed': true }
    ]) {
      const { api } = loadPreload(flags);
      assert.equal('systemTts' in api, false, JSON.stringify(flags));
      assert.equal('systemTtsProbe' in api, false, JSON.stringify(flags));
      assert.equal('getNeuralTtsStatus' in api, false, JSON.stringify(flags));
      assert.equal('onNeuralTtsAudio' in api, false, JSON.stringify(flags));
    }
  });

  it('exposes the neural methods only on the bridge whose own flag is true', () => {
    const probe = loadPreload(probeOnly).api;
    assert.equal(typeof probe.systemTtsProbe.getNeuralTtsStatus, 'function');
    assert.equal(typeof probe.systemTtsProbe.onNeuralTtsAudio, 'function');
    assert.equal('systemTts' in probe, false);

    const product = loadPreload(productOnly).api;
    assert.equal(typeof product.systemTts.getNeuralTtsStatus, 'function');
    assert.equal(typeof product.systemTts.onNeuralTtsAudio, 'function');
    assert.equal('systemTtsProbe' in product, false);
  });

  it('does not leak ipcRenderer onto the neural bridge surface', () => {
    const { api } = loadPreload({ [PROBE_FLAG]: true, [PRODUCT_FLAG]: true });
    for (const bridge of [api.systemTts, api.systemTtsProbe]) {
      for (const key of ['ipcRenderer', 'invoke', 'on', 'send', 'sendSync', 'require']) {
        assert.equal(key in bridge, false, key);
      }
    }
  });
});

describe('preload neural TTS source contract', () => {
  it('declares the exact channel names and keeps the existing bridge methods', () => {
    assert.match(
      preloadSrc,
      /getNeuralTtsStatus: \(\) => ipcRenderer\.invoke\('desktop:system-tts-neural-status'\)/
    );
    assert.match(
      preloadSrc,
      /onNeuralTtsAudio: \(cb\) => subscribeChannel\('desktop:system-tts-neural-audio', cb, true\)/
    );
    for (const kept of [
      "getGate: (locale) => ipcRenderer.invoke('desktop:system-tts-gate', locale)",
      "speak: (payload) => ipcRenderer.invoke('desktop:system-tts-speak', payload || {})",
      "stop: () => ipcRenderer.invoke('desktop:system-tts-stop')",
      "snapshot: () => ipcRenderer.invoke('desktop:system-tts-snapshot')",
      "onStatus: (cb) => subscribeChannel('desktop:system-tts-status', cb, true)",
      "onRange: (cb) => subscribeChannel('desktop:system-tts-range', cb, true)",
      "if (systemTtsProbeAllowed) {\n  desktopShell.systemTtsProbe = createSystemTtsBridge();\n}",
      "if (systemTtsProductAllowed) {\n  desktopShell.systemTts = createSystemTtsBridge();\n}",
      "contextBridge.exposeInMainWorld('desktopShell', desktopShell);"
    ]) {
      assert.ok(preloadSrc.includes(kept), `missing ${kept}`);
    }
    assert.doesNotMatch(preloadSrc, /^\s*import\s/m);
  });

  it('keeps the existing system TTS methods working alongside the neural ones', async () => {
    const p = loadPreload(productOnly);
    await p.api.systemTts.speak();
    await p.api.systemTts.snapshot();
    p.api.systemTts.onRange(() => {});
    assert.deepEqual(
      p.invokes.map((i) => [i.channel, ...i.args]),
      [
        ['desktop:system-tts-speak', {}],
        ['desktop:system-tts-snapshot']
      ]
    );
    assert.deepEqual(p.listeners.map((l) => l.channel), ['desktop:system-tts-range']);
  });
});
