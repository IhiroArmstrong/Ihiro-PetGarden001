/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guard: macOS speech helper fallback resilience.
 *
 * - Gate / speak / transcribe sessions settle with a stable code when the
 *   helper wedges and ignores SIGTERM (timeout -> SIGKILL -> bounded settle).
 * - A helper that ignores stdin "stop" is terminated by the parent.
 * - Spawn / child errors (ENOENT etc.) never carry the raw OS message or
 *   helper path into the result that crosses IPC to the renderer.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import {
  parseMacosSpeechHelperStdout,
  runMacosSpeechHelper,
  startMacosSpeechSpeak,
  startMacosSpeechTranscribe,
  stopMacosSpeechSpeak
} from './macosSpeechNative.js';

const RAW_ENOENT = 'spawn /Applications/Samatia.app/Contents/Resources/voiceInput/FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper ENOENT';

function fakeChild({ ignoreKill = true } = {}) {
  const child = new EventEmitter();
  child.stdout = Object.assign(new EventEmitter(), { setEncoding() {} });
  child.stderr = Object.assign(new EventEmitter(), { setEncoding() {} });
  child.stdin = Object.assign(new EventEmitter(), {
    destroyed: false,
    writableEnded: false,
    written: [],
    write(chunk) {
      this.written.push(String(chunk));
      return true;
    },
    end() {
      this.writableEnded = true;
    }
  });
  child.killed = false;
  child.kills = [];
  child.kill = (sig) => {
    child.kills.push(sig || 'SIGTERM');
    if (!ignoreKill) child.killed = true;
    return true;
  };
  return child;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function within(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + '_hung')), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function assertNoRawLeak(value) {
  const text = JSON.stringify(value);
  assert.doesNotMatch(text, /ENOENT|\/Applications|Samatia\.app|spawn /);
}

describe('macos speech helper fallback resilience', () => {
  it('runMacosSpeechHelper settles with helper_timeout and escalates to SIGKILL when the helper ignores SIGTERM', async () => {
    const child = fakeChild();
    const result = runMacosSpeechHelper(['gate'], {
      timeoutMs: 30,
      _platform: 'darwin',
      _ensureBuilt: () => true,
      _spawn: () => child
    });
    const res = await within(result, 6000, 'gate_timeout');
    assert.equal(res.ok, false);
    assert.equal(res.json.error, 'helper_timeout');
    assert.deepEqual(child.kills, ['SIGTERM', 'SIGKILL']);
  });

  it('runMacosSpeechHelper reports helper_timeout when a timed-out helper does close', async () => {
    const child = fakeChild();
    child.kill = (sig) => {
      child.kills.push(sig || 'SIGTERM');
      setTimeout(() => child.emit('close', null), 5);
      return true;
    };
    const res = await within(
      runMacosSpeechHelper(['gate'], {
        timeoutMs: 30,
        _platform: 'darwin',
        _ensureBuilt: () => true,
        _spawn: () => child
      }),
      3000,
      'gate_timeout_close'
    );
    assert.equal(res.ok, false);
    assert.equal(res.json.error, 'helper_timeout');
  });

  it('runMacosSpeechHelper maps async ENOENT to stable codes without the helper path', async () => {
    const child = fakeChild();
    const pending = runMacosSpeechHelper(['gate'], {
      _platform: 'darwin',
      _ensureBuilt: () => true,
      _spawn: () => child
    });
    const err = new Error(RAW_ENOENT);
    err.code = 'ENOENT';
    child.emit('error', err);
    const res = await within(pending, 1000, 'gate_enoent');
    assert.equal(res.ok, false);
    assert.equal(res.json.error, 'helper_crashed');
    assert.equal(res.json.detail, 'helper_missing');
    assertNoRawLeak(res);
  });

  it('runMacosSpeechHelper maps a synchronous spawn throw to stable codes', async () => {
    const res = await runMacosSpeechHelper(['gate'], {
      _platform: 'darwin',
      _ensureBuilt: () => true,
      _spawn: () => {
        throw new Error('spawn EAGAIN');
      }
    });
    assert.equal(res.json.error, 'helper_crashed');
    assert.equal(res.json.detail, 'helper_spawn_failed');
    assert.doesNotMatch(JSON.stringify(res), /EAGAIN/);
  });

  it('speak settles started and finished when the helper never starts and never exits', async () => {
    const child = fakeChild();
    const session = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child
    });
    const [started, finished] = await within(
      Promise.all([session.started, session.finished]),
      22000,
      'speak_never_started'
    );
    assert.equal(started.ok, false);
    assert.equal(started.error, 'speak_never_started');
    assert.equal(finished.ok, false);
    assert.equal(finished.json.error, 'speak_never_started');
    assert.deepEqual(child.kills, ['SIGTERM', 'SIGKILL']);
  });

  it('speak maps async ENOENT on started and finished to stable codes', async () => {
    const child = fakeChild();
    const session = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child
    });
    child.emit('error', Object.assign(new Error(RAW_ENOENT), { code: 'ENOENT' }));
    const started = await within(session.started, 1000, 'speak_enoent_started');
    const finished = await within(session.finished, 1000, 'speak_enoent_finished');
    assert.equal(started.error, 'helper_crashed');
    assert.equal(finished.json.error, 'helper_crashed');
    assertNoRawLeak({ started, finished });
  });

  it('speak terminates a helper that ignores stdin stop after it started', async () => {
    const child = fakeChild();
    const session = startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child
    });
    child.stdout.emit('data', '{"command":"speak","ok":true,"phase":"started"}\n');
    assert.equal((await within(session.started, 1000, 'speak_started')).phase, 'started');
    assert.equal(stopMacosSpeechSpeak(child), true);
    await sleep(11500);
    assert.deepEqual(child.kills, ['SIGTERM', 'SIGKILL']);
    child.stdout.emit('data', '{"command":"speak","ok":true,"phase":"stopped"}\n');
    child.emit('close', 0);
    const finished = await within(session.finished, 1000, 'speak_stop_close');
    assert.equal(finished.json.phase, 'stopped');
  });

  it('transcribe settles with helper_timeout when the helper ignores its max-seconds bound', async () => {
    const child = fakeChild();
    const session = startMacosSpeechTranscribe('en-US', 1, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child
    });
    const res = await within(session.finished, 37000, 'transcribe_timeout');
    assert.equal(res.ok, false);
    assert.equal(res.json.error, 'helper_timeout');
    assert.deepEqual(child.kills, ['SIGTERM', 'SIGKILL']);
  });

  it('transcribe maps async ENOENT to stable codes without the helper path', async () => {
    const child = fakeChild();
    const session = startMacosSpeechTranscribe('en-US', 5, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child
    });
    child.emit('error', Object.assign(new Error(RAW_ENOENT), { code: 'ENOENT' }));
    const res = await within(session.finished, 1000, 'transcribe_enoent');
    assert.equal(res.json.error, 'helper_crashed');
    assert.equal(res.json.detail, 'helper_missing');
    assertNoRawLeak(res);
  });

  it('a helper crash without JSON reports a bounded detail instead of raw stderr', () => {
    const parsed = parseMacosSpeechHelperStdout(
      '',
      134,
      'Fatal error: Unexpectedly found nil at /Users/build/macos-speech-helper.swift:42'
    );
    assert.equal(parsed.error, 'helper_crashed');
    assert.equal(parsed.detail, 'exit_134');
    const invalid = parseMacosSpeechHelperStdout('not json /Users/secret', 0, '');
    assert.equal(invalid.error, 'invalid_json');
    assert.equal(Object.hasOwn(invalid, 'raw'), false);
  });

  it('successful helper results keep stable stderr codes and drop raw stderr text', async () => {
    const child = fakeChild();
    const pending = runMacosSpeechHelper(['gate'], {
      _platform: 'darwin',
      _ensureBuilt: () => true,
      _spawn: () => child
    });
    child.stdout.emit('data', '{"ok":true,"voiceAvailable":true}\n');
    child.stderr.emit('data', 'warning: /Users/me/Library/something');
    child.emit('close', 0);
    const res = await within(pending, 1000, 'gate_ok');
    assert.equal(res.ok, true);
    assert.equal(res.stderr, 'helper_stderr');
  });
});
