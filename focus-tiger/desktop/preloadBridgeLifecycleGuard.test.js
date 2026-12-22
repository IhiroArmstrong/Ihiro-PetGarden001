/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Preload bridge lifecycle guard (offline; the sandboxed preload is evaluated
 * with a mocked `electron`, no Chromium). Covers gate flags, channel mapping,
 * boolean coercion, payload defaulting and subscription lifecycle.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const preloadSrc = readFileSync(join(here, 'preload.js'), 'utf8');

const GATE_CHANNELS = [
  'desktop:companion-allowed',
  'desktop:voice-input-probe-allowed',
  'desktop:system-tts-probe-allowed',
  'desktop:voice-input-product-allowed',
  'desktop:system-tts-product-allowed'
];

/**
 * @param {Record<string, unknown>} [flags]
 * @param {{ syncThrow?: boolean }} [opts]
 */
function loadPreload(flags = {}, opts = {}) {
  const syncCalls = [];
  const invokes = [];
  /** @type {{ channel: string, fn: Function }[]} */
  const listeners = [];
  let exposedName = '';
  let api = null;
  const electron = {
    contextBridge: {
      exposeInMainWorld(name, value) {
        exposedName = name;
        api = value;
      }
    },
    ipcRenderer: {
      sendSync(channel) {
        syncCalls.push(channel);
        if (opts.syncThrow) throw new Error('ipc_sync_unavailable');
        return flags[channel];
      },
      invoke(channel, ...args) {
        invokes.push({ channel, args });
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
  return { api, exposedName, syncCalls, invokes, listeners };
}

describe('preload bridge gating', () => {
  it('reads exactly the five gate flags via sendSync at load', () => {
    const p = loadPreload();
    assert.deepEqual(p.syncCalls, GATE_CHANNELS);
    assert.equal(p.exposedName, 'desktopShell');
    assert.equal(p.api.isDesktop, true);
  });

  it('hides companion, memory and probe/product bridges unless the gate is strictly true', () => {
    for (const flags of [
      {},
      Object.fromEntries(GATE_CHANNELS.map((c) => [c, false])),
      Object.fromEntries(GATE_CHANNELS.map((c) => [c, 'true'])),
      Object.fromEntries(GATE_CHANNELS.map((c) => [c, 1])),
      Object.fromEntries(GATE_CHANNELS.map((c) => [c, {}]))
    ]) {
      const { api } = loadPreload(flags);
      for (const key of [
        'companion',
        'yinPersonalMemory',
        'voiceInputProbe',
        'systemTtsProbe',
        'voiceInput',
        'systemTts'
      ]) {
        assert.equal(key in api, false, `${key} must stay hidden for ${JSON.stringify(flags)}`);
      }
    }
  });

  it('exposes each gated bridge independently when only its own flag is true', () => {
    const companion = loadPreload({ 'desktop:companion-allowed': true }).api;
    assert.equal(typeof companion.companion?.generate, 'function');
    assert.equal(typeof companion.yinPersonalMemory?.forget, 'function');
    assert.equal('voiceInput' in companion, false);

    const voice = loadPreload({ 'desktop:voice-input-product-allowed': true }).api;
    assert.equal(typeof voice.voiceInput?.start, 'function');
    assert.equal('voiceInputProbe' in voice, false);
    assert.equal('companion' in voice, false);

    const ttsProbe = loadPreload({ 'desktop:system-tts-probe-allowed': true }).api;
    assert.equal(typeof ttsProbe.systemTtsProbe?.speak, 'function');
    assert.equal('systemTts' in ttsProbe, false);
  });

  it('still exposes the always-on bridges when every gate read throws', () => {
    const { api } = loadPreload({}, { syncThrow: true });
    for (const key of ['localBackup', 'confideObservation', 'guidedMeditation', 'updater']) {
      assert.equal(typeof api[key], 'object', key);
    }
    assert.equal('companion' in api, false);
    assert.equal('voiceInput' in api, false);
  });

  it('does not leak ipcRenderer or require onto the exposed bridge', () => {
    const { api } = loadPreload(Object.fromEntries(GATE_CHANNELS.map((c) => [c, true])));
    const flat = JSON.stringify(Object.keys(api));
    assert.doesNotMatch(flat, /ipcRenderer|require|sendSync/);
    for (const value of Object.values(api)) {
      assert.notEqual(typeof value?.on, 'function');
      assert.notEqual(typeof value?.invoke, 'function');
      assert.notEqual(typeof value?.send, 'function');
    }
  });
});

describe('preload bridge channel mapping', () => {
  it('maps window lifecycle calls to their desktop channels', async () => {
    const p = loadPreload();
    await p.api.hide();
    await p.api.show();
    await p.api.quit();
    await p.api.getShellVisibility();
    await p.api.getWindowLayout();
    await p.api.applyWindowLayout('companion');
    await p.api.applyWindowLayout('fullscreen');
    assert.deepEqual(
      p.invokes.map((i) => i.channel),
      [
        'desktop:hide',
        'desktop:show',
        'desktop:quit',
        'desktop:shell-visibility-get',
        'desktop:window-layout-get',
        'desktop:window-layout-apply',
        'desktop:window-layout-apply'
      ]
    );
    assert.deepEqual(p.invokes[5].args, ['companion']);
    assert.deepEqual(p.invokes[6].args, ['fullscreen']);
  });

  it('coerces boolean setters so only truthy input becomes true', async () => {
    const p = loadPreload({ 'desktop:companion-allowed': true });
    for (const [value, expected] of [
      [true, true],
      [1, true],
      ['yes', true],
      [false, false],
      [0, false],
      ['', false],
      [null, false],
      [undefined, false]
    ]) {
      await p.api.setAlwaysOnTop(value);
      await p.api.setInputRhythmEnabled(value);
      await p.api.companion.setFocusing(value);
      await p.api.yinPersonalMemory.setConsent(value);
      const last = p.invokes.slice(-4);
      for (const call of last) {
        assert.deepEqual(call.args, [expected], `${call.channel} with ${JSON.stringify(value)}`);
      }
    }
  });

  it('defaults missing object payloads to an empty object', async () => {
    const p = loadPreload({ 'desktop:system-tts-product-allowed': true });
    await p.api.guidedMeditation.fetchRendition();
    await p.api.guidedMeditation.fetchRendition(null);
    await p.api.guidedMeditation.removeCache();
    await p.api.updater.fakeState();
    await p.api.systemTts.speak();
    await p.api.guidedMeditation.fetchRendition({ id: 'r1' });
    assert.deepEqual(
      p.invokes.map((i) => [i.channel, ...i.args]),
      [
        ['desktop:guided-meditation-fetch', {}],
        ['desktop:guided-meditation-fetch', {}],
        ['desktop:guided-meditation-cache-remove', {}],
        ['desktop:updater-fake-state', {}],
        ['desktop:system-tts-speak', {}],
        ['desktop:guided-meditation-fetch', { id: 'r1' }]
      ]
    );
  });
});

describe('preload subscription lifecycle', () => {
  const allFlags = Object.fromEntries(GATE_CHANNELS.map((c) => [c, true]));

  it('returns a no-op unsubscribe and registers nothing for non-function callbacks', () => {
    const p = loadPreload(allFlags);
    for (const sub of [
      p.api.onShellVisibility,
      p.api.onOpenPreferences,
      p.api.onYinVoicePushToTalk,
      p.api.onCheckoutReturn,
      p.api.onPracticeDeepLink,
      p.api.updater.onState,
      p.api.companion.onStatus,
      p.api.voiceInput.onStatus,
      p.api.systemTts.onRange
    ]) {
      for (const bad of [undefined, null, 'fn', 42, {}]) {
        const off = sub(bad);
        assert.equal(typeof off, 'function');
        assert.doesNotThrow(() => off());
      }
    }
    assert.equal(p.listeners.length, 0);
  });

  it('forwards only the payload (never the Electron event) to payload subscribers', () => {
    const p = loadPreload(allFlags);
    const got = [];
    p.api.onShellVisibility((payload) => got.push(['vis', payload]));
    p.api.onCheckoutReturn((payload) => got.push(['checkout', payload]));
    p.api.onPracticeDeepLink((payload) => got.push(['practice', payload]));
    p.api.companion.onStatus((payload) => got.push(['companion', payload]));
    for (const l of p.listeners) {
      l.fn({ sender: 'electron-event' }, { from: l.channel });
    }
    assert.deepEqual(got, [
      ['vis', { from: 'desktop:shell-visibility' }],
      ['checkout', { from: 'desktop:checkout-return' }],
      ['practice', { from: 'desktop:practice-deep-link' }],
      ['companion', { from: 'desktop:companion-status' }]
    ]);
  });

  it('calls signal-only subscribers with no arguments', () => {
    const p = loadPreload();
    const calls = [];
    p.api.onOpenPreferences((...args) => calls.push(['prefs', args.length]));
    p.api.onYinVoicePushToTalk((...args) => calls.push(['ptt', args.length]));
    for (const l of p.listeners) l.fn({ sender: 'electron-event' }, 'ignored');
    assert.deepEqual(calls, [
      ['prefs', 0],
      ['ptt', 0]
    ]);
  });

  it('unsubscribe removes only its own listener and is idempotent', () => {
    const p = loadPreload();
    const a = [];
    const b = [];
    const offA = p.api.onShellVisibility((v) => a.push(v));
    const offB = p.api.onShellVisibility((v) => b.push(v));
    assert.equal(p.listeners.length, 2);
    offA();
    offA();
    offA();
    assert.equal(p.listeners.length, 1);
    for (const l of p.listeners) l.fn({}, 'shown');
    assert.deepEqual(a, []);
    assert.deepEqual(b, ['shown']);
    offB();
    assert.equal(p.listeners.length, 0);
  });

  it('re-subscribing the same callback creates an independent listener', () => {
    const p = loadPreload();
    const seen = [];
    const cb = (v) => seen.push(v);
    const off1 = p.api.onCheckoutReturn(cb);
    p.api.onCheckoutReturn(cb);
    assert.equal(p.listeners.length, 2);
    off1();
    assert.equal(p.listeners.length, 1);
    for (const l of p.listeners) l.fn({}, 'x');
    assert.deepEqual(seen, ['x']);
  });
});
