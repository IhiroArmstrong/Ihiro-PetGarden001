/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ipcSrc = fs.readFileSync(path.join(here, 'systemTtsIpc.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(here, '..', 'preload.js'), 'utf8');
const helperSrc = fs.readFileSync(
  path.join(here, '..', 'native', 'macos-speech-helper.swift'),
  'utf8'
);

describe('systemTts onRange channel wiring', () => {
  it('forwards provider ranges to the renderer on desktop:system-tts-range with destroy guards', () => {
    assert.match(ipcSrc, /createTtsProvider\(\{ onRange: emitRange, onStatus: emitStatus \}\)/);
    const start = ipcSrc.indexOf('const emitRange = (range) => {');
    assert.ok(start >= 0);
    const block = ipcSrc.slice(start, ipcSrc.indexOf('};', start));
    assert.match(block, /win\.isDestroyed\?\.\(\)/);
    assert.match(block, /win\.webContents\.isDestroyed\?\.\(\)/);
    assert.match(block, /win\.webContents\.send\('desktop:system-tts-range', range\)/);
  });

  it('exposes onRange on the system TTS preload bridge like onStatus', () => {
    assert.match(
      preloadSrc,
      /onRange: \(cb\) => subscribeChannel\('desktop:system-tts-range', cb, true\)/
    );
  });

  it('emits speak range JSON from the native helper delegate', () => {
    assert.match(helperSrc, /willSpeakRangeOfSpeechString characterRange: NSRange/);
    for (const key of ['"phase": "range"', '"location": characterRange.location', '"length": characterRange.length', '"charCount": nsText.length', '"elapsedMs": elapsedMs']) {
      assert.ok(helperSrc.includes(key), `missing ${key}`);
    }
  });
});

describe('systemTts IPC live status push (lip-sync regression)', () => {
  // mock.module needs --experimental-test-module-mocks, so drive the real
  // attachSystemTtsIpc in a child process (same pattern as l1DesktopBoundaries).
  const childScript = "\nimport { mock } from 'node:test';\nconst mode = process.env.TTS_IPC_CASE;\nconst tick = () => new Promise((r) => setTimeout(r, 0));\nlet resolveFinish;\nconst finished = new Promise((r) => { resolveFinish = r; });\nlet rangeCb = null;\nconst fakeChild = { stdin: { write() {}, destroyed: false }, killed: false };\nmock.module(new URL('../voiceInput/macosSpeechNative.js', import.meta.url).href, {\n  namedExports: {\n    probeMacosTtsGate: async () => ({ ok: true }),\n    stopMacosSpeechSpeak: () => true,\n    startMacosSpeechSpeak: (...args) => {\n      rangeCb = args[3]?.onRange || null;\n      if (mode === 'error') {\n        return {\n          child: fakeChild,\n          started: Promise.resolve({ ok: false, error: 'speak_never_started' }),\n          finished: Promise.resolve({ ok: false, json: {} })\n        };\n      }\n      return {\n        child: fakeChild,\n        started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 5 }),\n        finished\n      };\n    }\n  }\n});\nconst { attachSystemTtsIpc } = await import('./systemTtsIpc.js');\nconst handlers = new Map();\nconst ipcMain = {\n  handle(ch, fn) { handlers.set(ch, fn); },\n  removeHandler(ch) { handlers.delete(ch); }\n};\nconst sent = [];\nconst win = {\n  isDestroyed: () => false,\n  webContents: {\n    isDestroyed: () => false,\n    send: (channel, payload) => sent.push(channel === 'desktop:system-tts-range' ? 'range:' + payload.location : 'status:' + payload?.status)\n  }\n};\nattachSystemTtsIpc({ ipcMain, getMainWindow: () => win });\nconst speakDone = handlers.get('desktop:system-tts-speak')({}, { locale: 'en-US', text: 'hello' });\nlet inFlight = null;\nif (mode === 'ok') {\n  await tick();\n  inFlight = [...sent];\n  rangeCb({ command: 'speak', ok: true, phase: 'range', location: 0, length: 1, charCount: 5, elapsedMs: 10 });\n  rangeCb({ command: 'speak', ok: true, phase: 'range', location: 2, length: 1, charCount: 5, elapsedMs: 20 });\n  resolveFinish({ ok: true, json: { ok: true, phase: 'finished', durationMs: 30 } });\n}\nconst result = await speakDone;\nprocess.stdout.write('\\n__RESULT__' + JSON.stringify({ ok: result.ok, inFlight, sent }) + '\\n');\n";

  function runCase(mode) {
    const run = spawnSync(
      process.execPath,
      ['--experimental-test-module-mocks', '--no-warnings', '--input-type=module', '-e', childScript],
      {
        cwd: here,
        env: { ...process.env, TTS_IPC_CASE: mode },
        encoding: 'utf8',
        timeout: 20000
      }
    );
    assert.equal(run.status, 0, run.stderr);
    const line = run.stdout.split('\n').find((l) => l.startsWith('__RESULT__'));
    assert.ok(line, 'missing child result: ' + run.stdout + run.stderr);
    return JSON.parse(line.slice('__RESULT__'.length));
  }

  it('renderer receives status speaking -> range -> status done during one desktop:system-tts-speak', () => {
    const out = runCase('ok');
    assert.equal(out.ok, true);
    assert.deepEqual(
      out.inFlight,
      ['status:speaking'],
      'speaking must be pushed while the utterance is still in flight'
    );
    assert.deepEqual(out.sent.slice(0, 4), ['status:speaking', 'range:0', 'range:2', 'status:done']);
    assert.ok(
      out.sent.slice(4).every((e) => e === 'status:done'),
      'trailing handler emit only repeats the terminal status'
    );
  });

  it('renderer receives status error after speaking when the helper fails', () => {
    const out = runCase('error');
    assert.equal(out.ok, false);
    assert.equal(out.sent[0], 'status:speaking');
    assert.ok(out.sent.length >= 2);
    assert.ok(out.sent.slice(1).every((e) => e === 'status:error'));
  });
});
