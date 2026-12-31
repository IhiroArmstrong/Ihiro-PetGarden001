/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  macosSpeechHelperLayout,
  parseMacosSpeechHelperStdout,
  probeMacosOnDeviceGate,
  resetMacosSpeechHelperRuntimeForTest,
  resolveMacosSpeechHelper,
  startMacosSpeechTranscribe
} from './macosSpeechNative.js';
import {
  createSpeechProvider,
  isTransientSpeechFailure,
  mapSpeechFailureReason
} from './speechProvider.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_DIR = path.join(__dirname, '..');

const tmpDirs = [];
function makeTmpDir(prefix = 'ft-speech-stab-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

function writeExecutableFile(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, '#!/bin/sh\nexit 0\n', 'utf8');
  fs.chmodSync(filePath, 0o755);
}

function makeFakeChild() {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = new EventEmitter();
  child.stdin.destroyed = false;
  child.stdin.writableEnded = false;
  child.stdin.writes = [];
  child.stdin.write = (chunk) => {
    child.stdin.writes.push(String(chunk));
  };
  child.stdin.end = () => {
    child.stdin.writableEnded = true;
  };
  child.kills = [];
  child.kill = (sig) => {
    child.kills.push(sig);
    return true;
  };
  return child;
}

afterEach(() => {
  resetMacosSpeechHelperRuntimeForTest();
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});

describe('macosSpeechNative stability hardening', () => {
  it('compiles into a staging path and swaps atomically, leaving no broken binary if codesign fails', () => {
    const labDir = makeTmpDir();
    const layout = macosSpeechHelperLayout(labDir);
    const seenOutPaths = [];

    const failRes = resolveMacosSpeechHelper({
      isPackaged: false,
      desktopDir: DESKTOP_DIR,
      labDir,
      platform: 'darwin',
      env: {},
      spawnSync: (cmd, args) => {
        if (cmd === 'swiftc') {
          const outPath = args[args.indexOf('-o') + 1];
          seenOutPaths.push(outPath);
          writeExecutableFile(outPath);
          return { status: 0, stdout: '', stderr: '' };
        }
        if (cmd === 'codesign') {
          return { status: 1, stdout: '', stderr: 'codesign failed' };
        }
        return { status: 0, stdout: '', stderr: '' };
      }
    });

    assert.equal(failRes.ok, false);
    assert.equal(failRes.reason, 'helper_build_failed');
    // Must not compile directly to final binPath or leave a half-signed binary behind.
    assert.notEqual(seenOutPaths[0], layout.binPath);
    assert.equal(fs.existsSync(layout.binPath), false);
    // Staging directories must be cleaned up.
    const leftover = fs.readdirSync(labDir).filter((n) => n.startsWith('.staging-'));
    assert.deepEqual(leftover, []);
  });

  it('ignores phase:listening in parseMacosSpeechHelperStdout so a crash after listening still reports helper_crashed with signal', () => {
    const listeningOnly = JSON.stringify({
      command: 'transcribe',
      ok: true,
      phase: 'listening',
      locale: 'en-US'
    });
    const parsed = parseMacosSpeechHelperStdout(`${listeningOnly}\n`, null, '', 'SIGABRT');
    assert.equal(parsed.ok, false);
    assert.equal(parsed.error, 'helper_crashed');
    assert.equal(parsed.detail, 'signal_SIGABRT');
    assert.equal(parsed.signal, 'SIGABRT');

    const withFinal = `${listeningOnly}\n${JSON.stringify({
      command: 'transcribe',
      ok: true,
      transcript: 'hello Yin'
    })}\n`;
    const okParsed = parseMacosSpeechHelperStdout(withFinal, 0, '');
    assert.equal(okParsed.ok, true);
    assert.equal(okParsed.transcript, 'hello Yin');
  });

  it('resolves startMacosSpeechTranscribe ready promise on listening phase or early crash', async () => {
    const okChild = makeFakeChild();
    const okSession = startMacosSpeechTranscribe('en-US', 15, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => okChild
    });
    queueMicrotask(() => {
      okChild.stdout.emit(
        'data',
        `${JSON.stringify({ command: 'transcribe', ok: true, phase: 'listening' })}\n`
      );
    });
    const readyOk = await okSession.ready;
    assert.equal(readyOk.ready, true);
    okChild.stdout.emit('data', `${JSON.stringify({ command: 'transcribe', ok: true, transcript: 'done' })}\n`);
    okChild.emit('close', 0, null);
    const finOk = await okSession.finished;
    assert.equal(finOk.ok, true);

    const crashChild = makeFakeChild();
    const crashSession = startMacosSpeechTranscribe('en-US', 15, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => crashChild
    });
    queueMicrotask(() => {
      crashChild.stderr.emit('data', 'fatal audio error');
      crashChild.emit('close', 134, 'SIGABRT');
    });
    const readyCrash = await crashSession.ready;
    assert.equal(readyCrash.ready, false);
    assert.equal(readyCrash.result.json.error, 'helper_crashed');
    assert.equal(readyCrash.result.json.detail, 'signal_SIGABRT');
  });

  it('deduplicates concurrent probeMacosOnDeviceGate calls for the same locale', async () => {
    const [r1, r2] = await Promise.all([
      probeMacosOnDeviceGate('en-US'),
      probeMacosOnDeviceGate('en-US')
    ]);
    // Both callers resolve to the exact same object produced by the single in-flight probe.
    assert.equal(r1, r2);
  });
});

describe('speechProvider cold-start retry, serialization & recovery', () => {
  it('classifies transient vs permanent speech errors accurately', () => {
    assert.equal(isTransientSpeechFailure('helper_crashed'), true);
    assert.equal(isTransientSpeechFailure('audio_engine_start_failed'), true);
    assert.equal(isTransientSpeechFailure('audio_format_invalid'), true);
    assert.equal(isTransientSpeechFailure('recognizer_unavailable'), true);
    assert.equal(isTransientSpeechFailure('helper_timeout'), true);
    assert.equal(isTransientSpeechFailure('speech_authorization_denied'), false);
    assert.equal(isTransientSpeechFailure('microphone_authorization_denied'), false);
    assert.equal(isTransientSpeechFailure('on_device_not_supported'), false);
    assert.equal(isTransientSpeechFailure('helper_prebuilt_missing'), false);
  });

  it('retries once automatically when gate fails transiently on cold start, then succeeds', async () => {
    let gateAttempts = 0;
    const provider = createSpeechProvider({
      platform: 'darwin',
      retryDelayMs: 0,
      gateRunner: async () => {
        gateAttempts += 1;
        if (gateAttempts === 1) {
          return {
            ok: false,
            gatePassed: false,
            json: { ok: false, error: 'helper_crashed', detail: 'signal_SIGKILL' },
            stderr: '',
            exitCode: null
          };
        }
        return {
          ok: true,
          gatePassed: true,
          json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
          stderr: '',
          exitCode: 0
        };
      },
      transcribeStarter: () => ({
        child: makeFakeChild(),
        ready: Promise.resolve({ ready: true }),
        finished: Promise.resolve({ ok: true, json: { ok: true, transcript: 'retried ok' }, stderr: '', exitCode: 0 })
      })
    });

    const start = await provider.startListening('en-US');
    assert.equal(start.ok, true);
    assert.equal(gateAttempts, 2);
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'retried ok');
  });

  it('retries once automatically when transcribe crashes before ready, then returns friendly copy if second attempt fails', async () => {
    let attempts = 0;
    const provider = createSpeechProvider({
      platform: 'darwin',
      retryDelayMs: 0,
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => {
        attempts += 1;
        const failResult = {
          ok: false,
          json: { ok: false, error: 'helper_crashed', detail: 'exit_134' },
          stderr: 'helper_stderr',
          exitCode: 134
        };
        return {
          child: makeFakeChild(),
          ready: Promise.resolve({ ready: false, result: failResult }),
          finished: Promise.resolve(failResult)
        };
      }
    });

    const start = await provider.startListening('en-US');
    assert.equal(start.ok, false);
    assert.equal(attempts, 2);
    assert.equal(provider.status, 'error');
    assert.doesNotMatch(start.userMessage, /Speech helper crashed/i);
    assert.match(start.userMessage, /try again or type instead/i);
  });

  it('never retries permission denied failures', async () => {
    let gateAttempts = 0;
    const provider = createSpeechProvider({
      platform: 'darwin',
      retryDelayMs: 0,
      gateRunner: async () => {
        gateAttempts += 1;
        return {
          ok: false,
          gatePassed: false,
          json: { ok: false, error: 'microphone_authorization_denied' },
          stderr: '',
          exitCode: 1
        };
      }
    });

    const start = await provider.startListening('en-US');
    assert.equal(start.ok, false);
    assert.equal(gateAttempts, 1);
    assert.match(start.userMessage, /Microphone permission was denied/i);
  });

  it('cancels and drains a previous active listening session when a new startListening arrives (single-instance serialization)', async () => {
    const children = [];
    const resolvers = [];
    const provider = createSpeechProvider({
      platform: 'darwin',
      retryDelayMs: 0,
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => {
        const child = makeFakeChild();
        children.push(child);
        let resolveFin;
        const finished = new Promise((r) => {
          resolveFin = r;
        });
        resolvers.push(resolveFin);
        return {
          child,
          ready: Promise.resolve({ ready: true }),
          cancel: () => {
            child.kill('SIGTERM');
            resolveFin({ ok: false, json: { ok: false, error: 'cancelled' }, stderr: '', exitCode: 0 });
          },
          finished
        };
      }
    });

    const s1 = await provider.startListening('en-US');
    assert.equal(s1.ok, true);
    assert.equal(children.length, 1);

    // Second surface (e.g. Daily Noticing or Help Center) starts listening while first is still open.
    const s2 = await provider.startListening('ja-JP');
    assert.equal(s2.ok, true);
    assert.equal(children.length, 2);
    assert.deepEqual(children[0].kills, ['SIGTERM']);
    assert.equal(provider.snapshot().locale, 'ja-JP');

    resolvers[1]({ ok: true, json: { ok: true, transcript: 'second surface ok' }, stderr: '', exitCode: 0 });
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'second surface ok');
  });

  it('transitions to error and emits onStatusChange when helper crashes unexpectedly mid-listening, allowing immediate recovery', async () => {
    const snapshots = [];
    let attempt = 0;
    let resolveFirstCrash;
    const provider = createSpeechProvider({
      platform: 'darwin',
      retryDelayMs: 0,
      onStatusChange: (snap) => snapshots.push(snap),
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => {
        attempt += 1;
        if (attempt === 1) {
          return {
            child: makeFakeChild(),
            ready: Promise.resolve({ ready: true }),
            finished: new Promise((r) => {
              resolveFirstCrash = r;
            })
          };
        }
        return {
          child: makeFakeChild(),
          ready: Promise.resolve({ ready: true }),
          finished: Promise.resolve({
            ok: true,
            json: { ok: true, transcript: 'recovered cleanly' },
            stderr: '',
            exitCode: 0
          })
        };
      }
    });

    assert.equal((await provider.startListening('en-US')).ok, true);
    assert.equal(provider.status, 'listening');

    // Helper crashes unexpectedly while listening.
    resolveFirstCrash({
      ok: false,
      json: { ok: false, error: 'helper_crashed', detail: 'signal_SIGABRT' },
      stderr: 'helper_stderr',
      exitCode: null
    });
    await new Promise((r) => setImmediate(r));

    assert.equal(provider.status, 'error');
    assert.equal(snapshots.length, 1);
    assert.equal(snapshots[0].status, 'error');
    assert.doesNotMatch(String(snapshots[0].error || ''), /Speech helper crashed/i);

    // Next surface (Daily Noticing / Help Center) can immediately start and succeed.
    assert.equal((await provider.startListening('en-US')).ok, true);
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'recovered cleanly');
  });

  it('never exposes raw Speech helper crashed copy for any error code', () => {
    const codes = [
      'helper_crashed',
      'helper_build_failed',
      'helper_prebuilt_missing',
      'helper_timeout',
      'audio_engine_start_failed',
      'audio_format_invalid',
      'audio_tap_empty',
      'recognizer_unavailable',
      'speech_authorization_denied',
      'microphone_authorization_denied',
      'on_device_not_supported',
      'platform_not_darwin',
      'unknown'
    ];
    for (const code of codes) {
      const msg = mapSpeechFailureReason({ error: code, detail: '/secret/path exit_134' });
      assert.doesNotMatch(msg, /Speech helper crashed|exit_134|\/secret\/path/i);
    }
  });
});

describe('macos-speech-helper.swift hardening contracts', () => {
  it('ignores SIGPIPE, handles SIGTERM/SIGINT, emits listening phase, prepares engine, and guards teardown', () => {
    const swiftSrc = fs.readFileSync(
      path.join(DESKTOP_DIR, 'native', 'macos-speech-helper.swift'),
      'utf8'
    );
    assert.equal(swiftSrc.includes('signal(SIGPIPE, SIG_IGN)'), true);
    assert.equal(swiftSrc.includes('DispatchSource.makeSignalSource'), true);
    assert.equal(swiftSrc.includes('"phase": "listening"'), true);
    assert.equal(swiftSrc.includes('engine.prepare()'), true);
    assert.equal(swiftSrc.includes('FileHandle.standardInput.availableData'), true);
    assert.equal(swiftSrc.includes('node.removeTap(onBus: 0)'), true);
    assert.equal(swiftSrc.includes('standardFormatWithSampleRate: 48_000'), false);
  });
});
