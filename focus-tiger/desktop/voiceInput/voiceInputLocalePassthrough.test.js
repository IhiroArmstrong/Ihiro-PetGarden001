/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Desktop voice-input { locale } passthrough: preload → IPC → speechProvider → macosSpeechNative.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

// electron is not installed on the shared Linux box; stub it for voiceInputIpc.js.
const electronStub = [
  'export const systemPreferences = {',
  "  getMediaAccessStatus() { return 'granted'; },",
  '  async askForMediaAccess() { return true; }',
  '};'
].join('\n');
const loaderSource = [
  'export async function resolve(specifier, context, nextResolve) {',
  "  if (specifier === 'electron') return { url: 'ft-fake:electron-voice-locale', shortCircuit: true };",
  '  return nextResolve(specifier, context);',
  '}',
  'export async function load(url, context, nextLoad) {',
  "  if (url === 'ft-fake:electron-voice-locale') {",
  "    return { format: 'module', shortCircuit: true, source: " + JSON.stringify(electronStub) + ' };',
  '  }',
  '  return nextLoad(url, context);',
  '}'
].join('\n');
register('data:text/javascript,' + encodeURIComponent(loaderSource), import.meta.url);

const { normalizeVoiceInputLocale } = await import('./voiceInputLocale.js');
const { createSpeechProvider } = await import('./speechProvider.js');
const { attachVoiceInputIpc } = await import('./voiceInputIpc.js');
const native = await import('./macosSpeechNative.js');

const here = path.dirname(fileURLToPath(import.meta.url));

function loadPreloadBridge() {
  const preloadSrc = readFileSync(path.join(here, '..', 'preload.js'), 'utf8');
  const calls = [];
  let exposed = null;
  const mockElectron = {
    contextBridge: {
      exposeInMainWorld(_name, api) {
        exposed = api;
      }
    },
    ipcRenderer: {
      sendSync(channel) {
        return (
          channel === 'desktop:voice-input-product-allowed' ||
          channel === 'desktop:voice-input-probe-allowed'
        );
      },
      invoke: async (channel, ...args) => {
        calls.push({ channel, args });
        return null;
      },
      on() {},
      removeListener() {}
    }
  };
  new Function('require', preloadSrc)(() => mockElectron);
  return { bridge: exposed.voiceInput || exposed.voiceInputProbe, calls };
}

describe('normalizeVoiceInputLocale', () => {
  const cases = [
    ['en', 'en-US'],
    ['en-US', 'en-US'],
    ['en_US', 'en-US'],
    [' EN-us ', 'en-US'],
    ['ja', 'ja-JP'],
    ['ja-JP', 'ja-JP'],
    ['ja_JP', 'ja-JP'],
    [' JA_jp ', 'ja-JP'],
    ['', 'en-US'],
    ['   ', 'en-US'],
    ['fr-FR', 'en-US'],
    ['zh-Hans', 'en-US'],
    ['--evil', 'en-US'],
    ['ja; rm -rf /', 'en-US'],
    [undefined, 'en-US'],
    [null, 'en-US'],
    [42, 'en-US'],
    [{}, 'en-US'],
    [{ locale: 'ja' }, 'ja-JP'],
    [{ locale: 'ja_JP' }, 'ja-JP'],
    [{ locale: 'en' }, 'en-US'],
    [{ locale: 7 }, 'en-US'],
    [{ locale: 'xx' }, 'en-US']
  ];
  for (const [input, expected] of cases) {
    it(JSON.stringify(input) + ' → ' + expected, () => {
      assert.equal(normalizeVoiceInputLocale(input), expected);
    });
  }
});

describe('preload voice input bridge forwards { locale }', () => {
  it('passes options through getGate and start, and stays compatible with no argument', async () => {
    const { bridge, calls } = loadPreloadBridge();
    assert.ok(bridge, 'voice input bridge exposed');
    await bridge.getGate({ locale: 'ja-JP' });
    await bridge.start({ locale: 'ja' });
    await bridge.getGate();
    await bridge.start();
    assert.deepEqual(calls, [
      { channel: 'desktop:voice-input-gate', args: [{ locale: 'ja-JP' }] },
      { channel: 'desktop:voice-input-start', args: [{ locale: 'ja' }] },
      { channel: 'desktop:voice-input-gate', args: [undefined] },
      { channel: 'desktop:voice-input-start', args: [undefined] }
    ]);
  });
});

describe('voiceInputIpc normalizes and forwards locale', () => {
  it('gate + start receive the whitelisted locale; invalid / missing fall back to en-US', async () => {
    const handlers = new Map();
    const ipcMain = {
      handle(ch, fn) {
        handlers.set(ch, fn);
      }
    };
    const provider = attachVoiceInputIpc({ ipcMain, getMainWindow: () => null });
    const gateLocales = [];
    const startLocales = [];
    provider.probeOnDeviceGate = async (locale) => {
      gateLocales.push(locale);
      return { ok: true, gatePassed: true };
    };
    provider.startListening = async (locale) => {
      startLocales.push(locale);
      return { ok: true, status: 'listening' };
    };
    const gate = handlers.get('desktop:voice-input-gate');
    const start = handlers.get('desktop:voice-input-start');
    const inputs = [
      { locale: 'en' },
      { locale: 'en-US' },
      { locale: 'ja' },
      { locale: 'ja-JP' },
      { locale: 'ja_JP' },
      { locale: 'klingon' },
      { locale: '' },
      { locale: 5 },
      {},
      undefined,
      'ja-JP'
    ];
    for (const input of inputs) {
      await gate({}, input);
      await start({}, input);
    }
    const expected = [
      'en-US',
      'en-US',
      'ja-JP',
      'ja-JP',
      'ja-JP',
      'en-US',
      'en-US',
      'en-US',
      'en-US',
      'en-US',
      'ja-JP'
    ];
    assert.deepEqual(gateLocales, expected);
    assert.deepEqual(startLocales, expected);
  });
});

describe('speechProvider uses the per-call locale', () => {
  function makeProvider() {
    const gateLocales = [];
    const transcribeLocales = [];
    const provider = createSpeechProvider({
      platform: 'darwin',
      locale: 'en-US',
      gateRunner: async (locale) => {
        gateLocales.push(locale);
        return { ok: true, gatePassed: true, json: { ok: true } };
      },
      transcribeStarter: (locale) => {
        transcribeLocales.push(locale);
        const child = new EventEmitter();
        child.stdin = { destroyed: false, write() {}, end() {} };
        return {
          child,
          finished: Promise.resolve({ ok: true, json: { ok: true, transcript: 'x' } })
        };
      }
    });
    return { provider, gateLocales, transcribeLocales };
  }

  it('gate and transcribe get ja-JP when requested, en-US by default', async () => {
    const { provider, gateLocales, transcribeLocales } = makeProvider();
    await provider.probeOnDeviceGate();
    await provider.startListening();
    await provider.stopListening();
    await provider.probeOnDeviceGate('ja-JP');
    await provider.startListening('ja-JP');
    await provider.stopListening();
    await provider.startListening('ja_JP');
    await provider.stopListening();
    await provider.startListening('bogus');
    await provider.stopListening();
    assert.deepEqual(gateLocales, ['en-US', 'en-US', 'ja-JP', 'ja-JP', 'ja-JP', 'en-US']);
    assert.deepEqual(transcribeLocales, ['en-US', 'ja-JP', 'ja-JP', 'en-US']);
  });

  it('snapshot reflects the last requested locale', async () => {
    const { provider } = makeProvider();
    assert.equal(provider.snapshot().locale, 'en-US');
    await provider.probeOnDeviceGate('ja');
    assert.equal(provider.snapshot().locale, 'ja-JP');
  });
});

describe('macosSpeechNative passes locale to the helper --locale argument', () => {
  it('transcribe spawn args carry ja-JP and default to en-US', async () => {
    const spawned = [];
    const hooks = {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: (_bin, args) => {
        spawned.push(args);
        const child = new EventEmitter();
        child.stdin = { on() {}, write() {}, end() {} };
        child.stdout = new EventEmitter();
        child.stderr = new EventEmitter();
        queueMicrotask(() => child.emit('close', 0));
        return child;
      }
    };
    const ja = native.startMacosSpeechTranscribe('ja-JP', 45, hooks);
    await ja.finished;
    const en = native.startMacosSpeechTranscribe(undefined, 45, hooks);
    await en.finished;
    assert.deepEqual(spawned[0].slice(0, 3), ['transcribe', '--locale', 'ja-JP']);
    assert.deepEqual(spawned[1].slice(0, 3), ['transcribe', '--locale', 'en-US']);
  });

  it('gate probe forwards its locale argument (source contract)', () => {
    const src = readFileSync(path.join(here, 'macosSpeechNative.js'), 'utf8');
    assert.match(src, /export async function probeMacosOnDeviceGate\(locale = 'en-US'\)/);
    assert.match(src, /\['gate', '--locale', locale\]/);
  });
});
