/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for the Electron main-process input rhythm, system TTS and voice input modules:
//   desktop/inputRhythm/inputRhythmPolicy.js, desktop/inputRhythm/sensorBridge.js,
//   desktop/systemTts/systemTtsIpc.js, desktop/systemTts/ttsProvider.js,
//   desktop/voiceInput/voiceInputLocale.js, desktop/voiceInput/voiceInputIpc.js
// Helpers / child processes are always fakes; nothing native is spawned.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { register } from 'node:module';
import { afterEach, describe, it } from 'node:test';

// electron is not installed on the shared Linux box; stub it for voiceInputIpc.js.
const electronStub = [
  'export const systemPreferences = {',
  "  getMediaAccessStatus() { return globalThis.__ftVoiceMicStatus || 'granted'; },",
  '  async askForMediaAccess() {',
  '    globalThis.__ftVoiceMicAsks = (globalThis.__ftVoiceMicAsks || 0) + 1;',
  '    return globalThis.__ftVoiceMicAskResult !== false;',
  '  }',
  '};'
].join('\n');
const loaderSource = [
  'export async function resolve(specifier, context, nextResolve) {',
  "  if (specifier === 'electron') return { url: 'ft-fake:electron-input-tts-voice', shortCircuit: true };",
  '  return nextResolve(specifier, context);',
  '}',
  'export async function load(url, context, nextLoad) {',
  "  if (url === 'ft-fake:electron-input-tts-voice') {",
  "    return { format: 'module', shortCircuit: true, source: " + JSON.stringify(electronStub) + ' };',
  '  }',
  '  return nextLoad(url, context);',
  '}'
].join('\n');
register('data:text/javascript,' + encodeURIComponent(loaderSource), import.meta.url);

const policy = await import('./inputRhythm/inputRhythmPolicy.js');
const { createInputRhythmSensorBridge } = await import('./inputRhythm/sensorBridge.js');
const { attachSystemTtsIpc } = await import('./systemTts/systemTtsIpc.js');
const { SYSTEM_TTS_PROBE_SAMPLES, createTtsProvider, mapTtsFailureReason } = await import(
  './systemTts/ttsProvider.js'
);
const { normalizeVoiceInputLocale, VOICE_INPUT_LOCALE_EN, VOICE_INPUT_LOCALE_JA } = await import(
  './voiceInput/voiceInputLocale.js'
);
const { attachVoiceInputIpc, attachVoiceInputProbeIpc } = await import('./voiceInput/voiceInputIpc.js');

const dirs = [];
function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-input-tts-voice-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
  delete globalThis.__ftVoiceMicStatus;
  delete globalThis.__ftVoiceMicAskResult;
  delete globalThis.__ftVoiceMicAsks;
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

// ---------------------------------------------------------------- inputRhythmPolicy

describe('inputRhythmPolicy edge guards (extra)', () => {
  it('coerces non-finite, negative, boolean and object feature values to safe numbers', () => {
    const f = policy.normalizeInputRhythmFeatures({
      switchCount5m: NaN,
      backspaceRatio5m: -Infinity,
      keyCount5m: '-4',
      backspaceCount5m: false,
      updatedAt: -1
    });
    assert.deepEqual(f, { ...policy.EMPTY_INPUT_RHYTHM_FEATURES });
    const g = policy.normalizeInputRhythmFeatures({
      switchCount5m: {},
      keyCount5m: [3],
      backspaceCount5m: '2.9',
      updatedAt: '1500.7'
    });
    assert.equal(g.switchCount5m, 0);
    assert.equal(g.keyCount5m, 3);
    assert.equal(g.backspaceCount5m, 2);
    assert.equal(g.updatedAt, 1500.7);
    assert.deepEqual(policy.normalizeInputRhythmFeatures('str'), { ...policy.EMPTY_INPUT_RHYTHM_FEATURES });
  });

  it('ignores inherited prototype keys when normalizing features', () => {
    const nullProto = Object.assign(Object.create(null), { keyCount5m: 6, bogus: 1 });
    assert.equal(policy.normalizeInputRhythmFeatures(nullProto).keyCount5m, 6);
    assert.equal('bogus' in policy.normalizeInputRhythmFeatures(nullProto), false);
    const polluted = JSON.parse('{"__proto__": {"keyCount5m": 7}, "switchCount5m": 1}');
    const out = policy.normalizeInputRhythmFeatures(polluted);
    assert.equal(out.keyCount5m, 0);
    assert.equal(out.switchCount5m, 1);
    assert.equal(Object.getPrototypeOf(out), Object.prototype);
  });

  it('prefs normalization never leaks prototype keys and returns fresh objects', () => {
    const a = policy.normalizeInputRhythmPrefs(Object.assign(Object.create(null), { enabled: true }));
    assert.deepEqual(a, { enabled: true });
    assert.deepEqual(policy.normalizeInputRhythmPrefs(Object.create(null)), { enabled: false });
    const b = policy.loadInputRhythmPrefs(tmpDir());
    b.enabled = true;
    assert.equal(policy.DEFAULT_INPUT_RHYTHM_PREFS.enabled, false);
    const c = policy.clearInputRhythmFeatures(tmpDir());
    c.keyCount5m = 5;
    assert.equal(policy.EMPTY_INPUT_RHYTHM_FEATURES.keyCount5m, 0);
  });

  it('saving identical features skips rewriting the file', () => {
    const ud = tmpDir();
    const feats = { keyCount5m: 4, backspaceCount5m: 1, backspaceRatio5m: 0.25, updatedAt: 10 };
    policy.saveInputRhythmFeatures(ud, feats);
    const file = policy.inputRhythmFeaturesPath(ud);
    const before = fs.statSync(file).mtimeMs;
    fs.utimesSync(file, new Date(before - 60_000), new Date(before - 60_000));
    const stamped = fs.statSync(file).mtimeMs;
    policy.saveInputRhythmFeatures(ud, { ...feats });
    assert.equal(fs.statSync(file).mtimeMs, stamped);
    policy.saveInputRhythmFeatures(ud, { ...feats, keyCount5m: 5 });
    assert.equal(policy.loadInputRhythmFeatures(ud).keyCount5m, 5);
  });

  it('paths live inside the given userData dir', () => {
    const ud = tmpDir();
    assert.equal(path.dirname(policy.inputRhythmPrefsPath(ud)), ud);
    assert.equal(path.dirname(policy.inputRhythmFeaturesPath(ud)), ud);
    assert.notEqual(policy.inputRhythmPrefsPath(ud), policy.inputRhythmFeaturesPath(ud));
  });
});

// ---------------------------------------------------------------- sensorBridge

function fakeSpawn() {
  const spawned = [];
  const spawnHelper = (handlers) => {
    const child = {
      killed: false,
      kills: 0,
      handlers,
      kill() {
        this.killed = true;
        this.kills += 1;
      }
    };
    spawned.push(child);
    return child;
  };
  return { spawned, spawnHelper, alive: () => spawned.filter((c) => !c.killed).length };
}

function makeBridge(opts = {}) {
  const ud = opts.ud || tmpDir();
  const helper = fakeSpawn();
  const clock = { t: 50_000_000 };
  const bridge = createInputRhythmSensorBridge({
    userDataDir: ud,
    platform: opts.platform || 'darwin',
    spawnHelper: opts.spawnHelper || helper.spawnHelper,
    now: () => clock.t
  });
  return { ud, helper, bridge, clock };
}

describe('sensorBridge edge guards (extra)', () => {
  it('spawnHelper returning null / undefined reverts the switch to off', () => {
    for (const ret of [null, undefined]) {
      const { bridge, ud } = makeBridge({ spawnHelper: () => ret });
      const s = bridge.setEnabled(true);
      assert.equal(s.enabled, false);
      assert.equal(policy.loadInputRhythmPrefs(ud).enabled, false);
      assert.equal(s.helperAlive, false);
    }
  });

  it('non-boolean truthy enable values are treated as disable', () => {
    const { bridge, helper } = makeBridge();
    bridge.setEnabled(true);
    for (const v of ['true', 1, {}, undefined]) {
      const s = bridge.setEnabled(v);
      assert.equal(s.enabled, false);
    }
    assert.equal(helper.alive(), 0);
  });

  it('getEnabled reflects persisted prefs and bootIfEnabled on non-darwin does not spawn', () => {
    const { bridge, ud, helper } = makeBridge({ platform: 'linux' });
    assert.equal(bridge.getEnabled(), false);
    policy.saveInputRhythmPrefs(ud, { enabled: true });
    assert.equal(bridge.getEnabled(), true);
    bridge.bootIfEnabled();
    assert.equal(helper.spawned.length, 0);
  });

  it('denied helper keeps the pref on and a later re-enable starts a fresh helper', () => {
    const { bridge, helper } = makeBridge();
    bridge.setEnabled(true);
    helper.spawned[0].handlers.onDenied('input_monitoring_denied');
    assert.equal(bridge.getEnabled(), true);
    const s = bridge.setEnabled(true);
    assert.equal(helper.spawned.length, 2);
    assert.equal(helper.alive(), 1);
    assert.equal(s.enabled, true);
    helper.spawned[1].handlers.onSample({ keys: 1 });
    assert.equal(bridge.snapshot().lastDenied, null);
  });

  it('persists aggregate features from samples and computes backspace ratio', () => {
    const { bridge, helper, ud, clock } = makeBridge();
    bridge.setEnabled(true);
    helper.spawned[0].handlers.onSample({ t: clock.t, keys: 8, backs: 2, switches: 3 });
    const f = policy.loadInputRhythmFeatures(ud);
    assert.equal(f.keyCount5m, 8);
    assert.equal(f.backspaceCount5m, 2);
    assert.equal(f.switchCount5m, 3);
    assert.equal(f.backspaceRatio5m, 0.25);
    assert.equal(f.updatedAt, clock.t);
  });

  it('primitive samples do not throw inside the helper callback', () => {
    const { bridge, helper } = makeBridge();
    bridge.setEnabled(true);
    const h = helper.spawned[0].handlers;
    for (const s of [5, 'x', true]) assert.doesNotThrow(() => h.onSample(s));
    assert.equal(bridge.snapshot().helperAlive, true);
  });

  it('a throwing kill() on the previous helper does not break disable or restart', () => {
    const children = [];
    const { bridge } = makeBridge({
      spawnHelper: () => {
        const c = { killed: false, kill() { throw new Error('kill failed'); } };
        children.push(c);
        return c;
      }
    });
    bridge.setEnabled(true);
    assert.doesNotThrow(() => bridge.setEnabled(true));
    assert.equal(children.length, 2);
    assert.doesNotThrow(() => bridge.dispose());
    assert.equal(bridge.snapshot().helperAlive, false);
  });

  it('clear is idempotent and leaves the window totals empty', () => {
    const { bridge, helper, clock } = makeBridge();
    bridge.setEnabled(true);
    helper.spawned[0].handlers.onSample({ t: clock.t, keys: 3, backs: 1, switches: 1 });
    bridge.clear();
    const s = bridge.clear();
    assert.equal(s.enabled, false);
    assert.equal(s.observed.switchCount, 0);
    assert.equal(helper.alive(), 0);
  });

  it('snapshot exposes availability, timing and observed stats shape', () => {
    const { bridge } = makeBridge();
    const s = bridge.snapshot('off');
    assert.equal(s.available, true);
    assert.equal(typeof s.timing, 'object');
    assert.equal(typeof s.observed, 'object');
    assert.equal(s.lastHeartbeatAt, 0);
    assert.equal(s.authorized, false);
  });
});

// ---------------------------------------------------------------- ttsProvider

function ttsHarness(extra = {}) {
  const sessions = [];
  const provider = createTtsProvider({
    startSpeak: (text, locale, _rate, deps) => {
      const s = { text, locale, deps, started: deferred(), finished: deferred(), child: { stdin: { on() {} } }, stops: 0 };
      sessions.push(s);
      return { child: s.child, started: s.started.promise, finished: s.finished.promise };
    },
    stopSpeak: () => {
      if (sessions.length) sessions[sessions.length - 1].stops += 1;
    },
    ...extra
  });
  return { provider, sessions };
}

describe('ttsProvider edge guards', () => {
  it('prototype-key locales never become the spoken probe sample', async () => {
    for (const locale of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
      for (const text of [undefined, '']) {
        const { provider, sessions } = ttsHarness();
        const p = provider.speak(locale, text);
        assert.equal(sessions.length, 1);
        assert.equal(typeof sessions[0].text, 'string', locale);
        assert.equal(sessions[0].text, SYSTEM_TTS_PROBE_SAMPLES['en-US'], locale);
        sessions[0].started.resolve({ phase: 'started', startLatencyMs: 1 });
        sessions[0].finished.resolve({ ok: true, json: { ok: true } });
        const r = await p;
        assert.equal(r.ok, true);
        assert.equal(typeof r.text, 'string');
      }
    }
  });

  it('known locales still pick their own probe sample and explicit text wins', async () => {
    const { provider, sessions } = ttsHarness();
    void provider.speak('ja-JP');
    assert.equal(sessions[0].text, SYSTEM_TTS_PROBE_SAMPLES['ja-JP']);
    void provider.speak('ja-JP', 'こんにちは');
    assert.equal(sessions[1].text, 'こんにちは');
    void provider.speak('fr-FR');
    assert.equal(sessions[2].text, SYSTEM_TTS_PROBE_SAMPLES['en-US']);
  });

  it('maps failure reasons and never leaks low-level detail', () => {
    assert.equal(mapTtsFailureReason({ error: 'empty_text' }), 'Nothing to speak.');
    assert.equal(mapTtsFailureReason({ error: 'constructor' }), 'System TTS failed. Please try again.');
    assert.equal(mapTtsFailureReason({ error: '__proto__' }), 'System TTS failed. Please try again.');
    assert.equal(mapTtsFailureReason({}), 'System TTS failed. Please try again.');
    assert.equal(
      mapTtsFailureReason({ error: 'helper_crashed', detail: '/secret/path' }),
      'Speech helper crashed before finishing.'
    );
  });

  it('startSpeak throwing synchronously converges to an error result', async () => {
    const provider = createTtsProvider({
      startSpeak: () => {
        throw new Error('spawn exploded');
      },
      stopSpeak: () => {}
    });
    const r = await provider.speak('en-US', 'hi');
    assert.equal(r.ok, false);
    assert.equal(r.status, 'error');
    assert.equal(r.json.error, 'helper_crashed');
    assert.equal(provider.snapshot().status, 'error');
  });

  it('startSpeak returning nothing converges to an error result', async () => {
    const provider = createTtsProvider({ startSpeak: () => null, stopSpeak: () => {} });
    const r = await provider.speak('en-US', 'hi');
    assert.equal(r.ok, false);
    assert.equal(r.status, 'error');
  });

  it('rejected started / finished promises settle as failures without unhandled rejections', async () => {
    const { provider, sessions } = ttsHarness();
    const p = provider.speak('en-US', 'hi');
    sessions[0].started.reject(new Error('start rejected'));
    sessions[0].finished.reject(new Error('finish rejected'));
    const r = await p;
    assert.equal(r.ok, false);
    assert.equal(r.status, 'error');
  });

  it('stop when idle or after completion reports nothing speaking', async () => {
    const { provider, sessions } = ttsHarness();
    assert.deepEqual(await provider.stop(), { ok: false, status: 'idle', userMessage: 'Nothing is speaking.' });
    const p = provider.speak('en-US', 'hi');
    sessions[0].started.resolve({ phase: 'started', startLatencyMs: 2 });
    sessions[0].finished.resolve({ ok: true, json: { ok: true, phase: 'finished' } });
    assert.equal((await p).status, 'done');
    const s = await provider.stop();
    assert.equal(s.ok, false);
    assert.equal(s.status, 'done');
    assert.equal(sessions[0].stops, 0);
  });

  it('user stop during speaking settles stop() and the pending speak() consistently', async () => {
    const { provider, sessions } = ttsHarness();
    const p = provider.speak('en-US', 'hi');
    sessions[0].started.resolve({ phase: 'started', startLatencyMs: 4 });
    await flush();
    const st = provider.stop();
    assert.equal(sessions[0].stops, 1);
    sessions[0].finished.resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    const stopResult = await st;
    const speakResult = await p;
    assert.equal(stopResult.ok, true);
    assert.equal(stopResult.phase, 'stopped');
    assert.equal(speakResult.ok, true);
    assert.equal(provider.snapshot().status, 'done');
  });

  it('a new speak preempts the active one; the old speak resolves as superseded', async () => {
    const { provider, sessions } = ttsHarness();
    const first = provider.speak('en-US', 'one');
    sessions[0].started.resolve({ phase: 'started', startLatencyMs: 1 });
    await flush();
    const second = provider.speak('en-US', 'two');
    assert.equal(sessions[0].stops, 1);
    sessions[0].finished.resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    const r1 = await first;
    assert.equal(r1.superseded, true);
    assert.equal(r1.ok, false);
    sessions[1].started.resolve({ phase: 'started', startLatencyMs: 1 });
    sessions[1].finished.resolve({ ok: true, json: { ok: true } });
    const r2 = await second;
    assert.equal(r2.ok, true);
    assert.equal(r2.text, 'two');
    assert.equal(provider.snapshot().status, 'done');
  });

  it('helper start failure maps to a user message and clears the active child', async () => {
    const { provider, sessions } = ttsHarness();
    const p = provider.speak('ja-JP', 'x');
    sessions[0].started.resolve({ ok: false, error: 'voice_unavailable' });
    sessions[0].finished.resolve({ ok: false, json: { ok: false, error: 'voice_unavailable' } });
    const r = await p;
    assert.equal(r.ok, false);
    assert.equal(r.userMessage, 'No system voice is available for this language.');
    const s = await provider.stop();
    assert.equal(s.userMessage, 'Nothing is speaking.');
  });

  it('stopSpeak throwing (EPIPE) is swallowed by stop()', async () => {
    const { provider, sessions } = ttsHarness({
      stopSpeak: () => {
        throw new Error('EPIPE');
      }
    });
    const p = provider.speak('en-US', 'hi');
    sessions[0].started.resolve({ phase: 'started' });
    await flush();
    const st = provider.stop();
    sessions[0].finished.resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    assert.equal((await st).ok, true);
    await p;
  });

  it('snapshot is a plain copy and probeGate forwards locale', async () => {
    const seen = [];
    const provider = createTtsProvider({
      probeGate: async (l) => {
        seen.push(l);
        return { gatePassed: true };
      }
    });
    const snap = provider.snapshot();
    snap.status = 'mutated';
    assert.equal(provider.snapshot().status, 'idle');
    assert.equal(provider.snapshot().locale, 'en-US');
    assert.deepEqual(await provider.probeGate('ja-JP'), { gatePassed: true });
    assert.deepEqual(seen, ['ja-JP']);
  });
});

// ---------------------------------------------------------------- systemTtsIpc

function ipcHarness() {
  const handlers = new Map();
  const removed = [];
  const ipcMain = {
    handle(ch, fn) {
      if (handlers.has(ch)) throw new Error('duplicate handler: ' + ch);
      handlers.set(ch, fn);
    },
    removeHandler(ch) {
      removed.push(ch);
      handlers.delete(ch);
    }
  };
  return { handlers, removed, ipcMain };
}

describe('systemTtsIpc edge guards', () => {
  it('sanitizes speak payloads and gate locales before reaching the provider', async () => {
    const { handlers, ipcMain } = ipcHarness();
    const provider = attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    const calls = [];
    provider.speak = async (locale, text) => {
      calls.push(['speak', locale, text]);
      return { ok: true };
    };
    provider.probeGate = async (locale) => {
      calls.push(['gate', locale]);
      return { ok: true };
    };
    const speak = handlers.get('desktop:system-tts-speak');
    const gate = handlers.get('desktop:system-tts-gate');
    for (const payload of [undefined, null, [], 'str', 5, { text: 9, locale: 3 }, { text: 'a', locale: '   ' }]) {
      await speak({}, payload);
    }
    await speak({}, { text: '', locale: '  ja-JP ' });
    await speak({}, { text: 'hi', locale: 'constructor' });
    assert.deepEqual(calls.splice(0), [
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', undefined],
      ['speak', 'en-US', 'a'],
      ['speak', 'ja-JP', ''],
      ['speak', 'constructor', 'hi']
    ]);
    for (const l of [undefined, null, 4, {}, '  ', ' ja ']) await gate({}, l);
    assert.deepEqual(calls, [
      ['gate', 'en-US'],
      ['gate', 'en-US'],
      ['gate', 'en-US'],
      ['gate', 'en-US'],
      ['gate', 'en-US'],
      ['gate', 'ja']
    ]);
  });

  it('registers all four channels, tolerates re-attach, and snapshot returns provider state', async () => {
    const { handlers, removed, ipcMain } = ipcHarness();
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.doesNotThrow(() => attachSystemTtsIpc({ ipcMain, getMainWindow: () => null }));
    for (const ch of ['desktop:system-tts-gate', 'desktop:system-tts-speak', 'desktop:system-tts-stop', 'desktop:system-tts-snapshot']) {
      assert.equal(typeof handlers.get(ch), 'function', ch);
      assert.ok(removed.includes(ch), ch);
    }
    const snap = await handlers.get('desktop:system-tts-snapshot')({});
    assert.equal(snap.status, 'idle');
  });

  it('stop and status pushes skip destroyed windows, missing webContents and null windows', async () => {
    for (const win of [
      null,
      { isDestroyed: () => true, webContents: { isDestroyed: () => false, send() { throw new Error('sent'); } } },
      { isDestroyed: () => false, webContents: null },
      { isDestroyed: () => false, webContents: { isDestroyed: () => true, send() { throw new Error('sent'); } } }
    ]) {
      const { handlers, ipcMain } = ipcHarness();
      const provider = attachSystemTtsIpc({ ipcMain, getMainWindow: () => win });
      provider.stop = async () => ({ ok: false });
      await assert.doesNotReject(() => handlers.get('desktop:system-tts-stop')({}));
    }
  });

  it('status push delivers provider snapshot to a live window', async () => {
    const sent = [];
    const win = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (ch, p) => sent.push([ch, p]) } };
    const { handlers, ipcMain } = ipcHarness();
    const provider = attachSystemTtsIpc({ ipcMain, getMainWindow: () => win });
    provider.stop = async () => ({ ok: false });
    await handlers.get('desktop:system-tts-stop')({});
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], 'desktop:system-tts-status');
    assert.equal(sent[0][1].status, provider.snapshot().status);
  });

  it('getMainWindow missing is tolerated', async () => {
    const { handlers, ipcMain } = ipcHarness();
    const provider = attachSystemTtsIpc({ ipcMain });
    provider.stop = async () => ({ ok: true });
    await assert.doesNotReject(() => handlers.get('desktop:system-tts-stop')({}));
  });
});

// ---------------------------------------------------------------- voiceInputLocale

describe('voiceInputLocale edge guards', () => {
  it('prototype keys and lookalikes fall back to en-US', () => {
    for (const v of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'japanese', 'jamaica', 'jam', 'english', 'e', 'j']) {
      assert.equal(normalizeVoiceInputLocale(v), VOICE_INPUT_LOCALE_EN, v);
    }
    for (const v of [{ locale: 'constructor' }, { locale: '__proto__' }]) {
      assert.equal(normalizeVoiceInputLocale(v), VOICE_INPUT_LOCALE_EN);
    }
  });

  it('region variants normalize and non-primitive locale values fall back', () => {
    for (const v of ['ja-JP', 'ja_jp', 'ja-JP-x-foo', ' JA ', 'ja-']) assert.equal(normalizeVoiceInputLocale(v), VOICE_INPUT_LOCALE_JA, v);
    for (const v of ['en-GB', 'en_AU', 'EN']) assert.equal(normalizeVoiceInputLocale(v), VOICE_INPUT_LOCALE_EN, v);
    for (const v of [{ locale: ['ja'] }, { locale: {} }, { locale: null }, [], ['ja'], true, Symbol.iterator ? 1n : 0]) {
      assert.equal(normalizeVoiceInputLocale(v), VOICE_INPUT_LOCALE_EN);
    }
  });
});

// ---------------------------------------------------------------- voiceInputIpc

describe('voiceInputIpc edge guards', () => {
  function setup(win) {
    const h = ipcHarness();
    const provider = attachVoiceInputIpc({ ipcMain: h.ipcMain, getMainWindow: () => win });
    return { ...h, provider };
  }

  it('registers the four handlers and exposes the probe alias', () => {
    const { handlers } = setup(null);
    for (const ch of ['desktop:voice-input-gate', 'desktop:voice-input-start', 'desktop:voice-input-stop', 'desktop:voice-input-snapshot']) {
      assert.equal(typeof handlers.get(ch), 'function', ch);
    }
    assert.equal(attachVoiceInputProbeIpc, attachVoiceInputIpc);
  });

  it('gate/start/stop succeed when the window has no webContents or is destroyed', async () => {
    for (const win of [
      { isDestroyed: () => false, webContents: null },
      { isDestroyed: () => true },
      { isDestroyed: () => false, webContents: { isDestroyed: () => true, send() { throw new Error('sent to destroyed'); } } },
      null
    ]) {
      const { handlers, provider } = setup(win);
      provider.probeOnDeviceGate = async () => ({ ok: true, gatePassed: true });
      provider.startListening = async () => ({ ok: true, status: 'listening' });
      provider.stopListening = async () => ({ ok: true, transcript: 'hello' });
      assert.deepEqual(await handlers.get('desktop:voice-input-gate')({}, {}), { ok: true, gatePassed: true });
      assert.deepEqual(await handlers.get('desktop:voice-input-start')({}, {}), { ok: true, status: 'listening' });
      assert.deepEqual(await handlers.get('desktop:voice-input-stop')({}), { ok: true, transcript: 'hello' });
    }
  });

  it('pushes status to a live window after gate / stop', async () => {
    const sent = [];
    const win = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (ch) => sent.push(ch) } };
    const { handlers, provider } = setup(win);
    provider.probeOnDeviceGate = async () => ({ ok: true });
    provider.stopListening = async () => ({ ok: true, transcript: 'ok' });
    await handlers.get('desktop:voice-input-gate')({}, {});
    await handlers.get('desktop:voice-input-stop')({});
    assert.deepEqual(sent, ['desktop:voice-input-status', 'desktop:voice-input-status']);
  });

  it('on darwin, denied microphone permission short-circuits start without calling the provider', async () => {
    const prev = Object.getOwnPropertyDescriptor(process, 'platform');
    Object.defineProperty(process, 'platform', { value: 'darwin' });
    try {
      globalThis.__ftVoiceMicStatus = 'denied';
      globalThis.__ftVoiceMicAskResult = false;
      const { handlers, provider } = setup(null);
      let starts = 0;
      provider.startListening = async () => {
        starts += 1;
        return { ok: true };
      };
      const r = await handlers.get('desktop:voice-input-start')({}, { locale: 'ja' });
      assert.equal(r.ok, false);
      assert.equal(r.status, 'error');
      assert.equal(starts, 0);
      assert.equal(globalThis.__ftVoiceMicAsks, 1);

      globalThis.__ftVoiceMicAskResult = true;
      const locales = [];
      provider.startListening = async (l) => {
        locales.push(l);
        return { ok: true };
      };
      assert.equal((await handlers.get('desktop:voice-input-start')({}, { locale: 'ja' })).ok, true);
      globalThis.__ftVoiceMicStatus = 'granted';
      await handlers.get('desktop:voice-input-start')({}, { locale: 'constructor' });
      assert.deepEqual(locales, ['ja-JP', 'en-US']);
      assert.equal(globalThis.__ftVoiceMicAsks, 2);
    } finally {
      Object.defineProperty(process, 'platform', prev);
    }
  });

  it('concurrent start calls are forwarded independently and provider results pass through', async () => {
    const { handlers, provider } = setup(null);
    let active = 0;
    let maxActive = 0;
    provider.startListening = async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await flush();
      active -= 1;
      return { ok: true, status: 'listening' };
    };
    const start = handlers.get('desktop:voice-input-start');
    const results = await Promise.all([start({}, {}), start({}, {}), start({}, {})]);
    assert.equal(results.every((r) => r.ok === true), true);
    assert.equal(maxActive, 3);
  });

  it('stop returning null / undefined is tolerated and snapshot reflects provider', async () => {
    const { handlers, provider } = setup(null);
    provider.stopListening = async () => undefined;
    assert.equal(await handlers.get('desktop:voice-input-stop')({}), undefined);
    provider.stopListening = async () => null;
    assert.equal(await handlers.get('desktop:voice-input-stop')({}), null);
    const snap = handlers.get('desktop:voice-input-snapshot')({});
    assert.equal(typeof snap.status, 'string');
  });

  it('provider rejection propagates as a rejected invoke (no silent success)', async () => {
    const { handlers, provider } = setup(null);
    provider.probeOnDeviceGate = async () => {
      throw new Error('gate exploded');
    };
    await assert.rejects(() => handlers.get('desktop:voice-input-gate')({}, {}), /gate exploded/);
  });
});
