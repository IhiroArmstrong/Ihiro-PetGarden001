/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import {
  macosSpeechHelperLayout,
  macosSpeechHelperPath,
  createSpeechHelperLineReader,
  parseMacosSpeechHelperJsonLines,
  parseMacosSpeechHelperStdout,
  startMacosSpeechSpeak
} from './macosSpeechNative.js';

describe('macosSpeechNative helper layout', () => {
  it('places the binary inside a .app so Speech TCC can attach', () => {
    const layout = macosSpeechHelperLayout('/tmp/ft-speech-layout-test');
    assert.equal(path.basename(layout.appDir), 'FocusTigerSpeechHelper.app');
    assert.equal(
      layout.binPath,
      path.join(layout.appDir, 'Contents', 'MacOS', 'macos-speech-helper')
    );
    assert.equal(layout.plistPath, path.join(layout.appDir, 'Contents', 'Info.plist'));
    assert.equal(macosSpeechHelperPath().endsWith('FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper'), true);
  });

  it('maps a helper abort with empty stdout to helper_crashed', () => {
    const json = parseMacosSpeechHelperStdout('', 134, '');
    assert.equal(json.error, 'helper_crashed');
    assert.equal(json.ok, false);
    assert.equal(json.exitCode, 134);
  });

  it('parses multi-line speak stdout for started/finished phases', () => {
    const stdout = [
      '{"command":"speak","ok":true,"phase":"started","startLatencyMs":120}',
      '{"command":"speak","ok":true,"phase":"finished","startLatencyMs":120,"durationMs":1800}'
    ].join('\n');
    const lines = parseMacosSpeechHelperJsonLines(stdout);
    assert.equal(lines.length, 2);
    assert.equal(lines[0].phase, 'started');
    assert.equal(lines[1].phase, 'finished');
  });

  it('keeps the transcript when live level lines come first', () => {
    const stdout = [
      '{"command":"level","ok":true,"rms":0.02}',
      '{"command":"transcribe","ok":true,"transcript":"hello"}'
    ].join('\n');
    const json = parseMacosSpeechHelperStdout(stdout, 0, '');
    assert.equal(json.command, 'transcribe');
    assert.equal(json.transcript, 'hello');
  });

  it('reads live level lines as they arrive', () => {
    const seen = [];
    const read = createSpeechHelperLineReader((json) => {
      if (json.command === 'level' && Number.isFinite(Number(json.rms))) {
        seen.push(Number(json.rms));
      }
    });
    read('{"command":"level","ok":true,"rms":0.02}\n');
    read('{"command":"level","rms":"nope"}\n{"command":"transcribe","ok":true}\n');
    assert.deepEqual(seen, [0.02]);
  });
});

describe('macosSpeechNative speak onRange', () => {
  function fakeSpeakChild() {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdin = { write() {}, destroyed: false, writableEnded: false };
    child.killed = false;
    return child;
  }

  function startFakeSpeak(child, deps = {}) {
    return startMacosSpeechSpeak('hello', 'en-US', null, {
      platform: 'darwin',
      ensureBuilt: () => true,
      spawn: () => child,
      ...deps
    });
  }

  const startedLine = '{"command":"speak","ok":true,"phase":"started","startLatencyMs":90}\n';
  const rangeLine = (location, length) =>
    `{"command":"speak","ok":true,"phase":"range","location":${location},"length":${length},"charCount":5,"elapsedMs":${100 + location}}\n`;
  const finishedLine = '{"command":"speak","ok":true,"phase":"finished","startLatencyMs":90,"durationMs":800}\n';

  it('forwards multiple range events after started, including split chunks', async () => {
    const child = fakeSpeakChild();
    const seen = [];
    const session = startFakeSpeak(child, { onRange: (range) => seen.push(range) });
    child.stdout.emit('data', startedLine + rangeLine(0, 1).slice(0, 20));
    child.stdout.emit('data', rangeLine(0, 1).slice(20));
    child.stdout.emit('data', rangeLine(1, 2));
    const started = await session.started;
    assert.equal(started.phase, 'started');
    child.stdout.emit('data', rangeLine(3, 2));
    child.stdout.emit('data', finishedLine);
    child.emit('close', 0);
    const finished = await session.finished;
    assert.equal(finished.ok, true);
    assert.equal(finished.json.phase, 'finished');
    assert.deepEqual(
      seen.map((r) => [r.location, r.length, r.charCount]),
      [[0, 1, 5], [1, 2, 5], [3, 2, 5]]
    );
  });

  it('does not forward range lines that arrive before started', async () => {
    const child = fakeSpeakChild();
    const seen = [];
    const session = startFakeSpeak(child, { onRange: (range) => seen.push(range) });
    child.stdout.emit('data', rangeLine(0, 1));
    child.stdout.emit('data', startedLine);
    child.stdout.emit('data', rangeLine(1, 1));
    await session.started;
    child.emit('close', 0);
    await session.finished;
    assert.deepEqual(seen.map((r) => r.location), [1]);
  });

  it('isolates onRange callback errors from started and finished', async () => {
    const child = fakeSpeakChild();
    let calls = 0;
    const session = startFakeSpeak(child, {
      onRange: () => {
        calls += 1;
        throw new Error('range consumer failed');
      }
    });
    child.stdout.emit('data', startedLine);
    assert.doesNotThrow(() => child.stdout.emit('data', rangeLine(0, 1)));
    assert.doesNotThrow(() => child.stdout.emit('data', rangeLine(1, 1)));
    const started = await session.started;
    assert.equal(started.phase, 'started');
    child.stdout.emit('data', finishedLine);
    child.emit('close', 0);
    const finished = await session.finished;
    assert.equal(finished.ok, true);
    assert.equal(finished.json.phase, 'finished');
    assert.equal(calls, 2);
  });

  it('stops forwarding ranges after the helper closes or errors', async () => {
    const child = fakeSpeakChild();
    const seen = [];
    const session = startFakeSpeak(child, { onRange: (range) => seen.push(range) });
    child.stdout.emit('data', startedLine + rangeLine(0, 1));
    await session.started;
    child.emit('close', 0);
    await session.finished;
    child.stdout.emit('data', rangeLine(1, 1));
    assert.equal(seen.length, 1);
    assert.equal(child.stdout.listenerCount('data') >= 0, true);

    const errored = fakeSpeakChild();
    const erroredSeen = [];
    const erroredSession = startFakeSpeak(errored, { onRange: (range) => erroredSeen.push(range) });
    errored.stdout.emit('data', startedLine);
    await erroredSession.started;
    errored.emit('error', new Error('spawn failed'));
    errored.stdout.emit('data', rangeLine(2, 1));
    const result = await erroredSession.finished;
    assert.equal(result.ok, false);
    assert.equal(erroredSeen.length, 0);
  });

  it('stays backward compatible without onRange', async () => {
    const child = fakeSpeakChild();
    const session = startFakeSpeak(child);
    child.stdout.emit('data', startedLine + rangeLine(0, 1) + finishedLine);
    const started = await session.started;
    assert.equal(started.phase, 'started');
    child.emit('close', 0);
    const finished = await session.finished;
    assert.equal(finished.ok, true);
    assert.equal(finished.json.phase, 'finished');
    assert.equal(finished.lines.filter((line) => line.phase === 'range').length, 1);
  });

  it('keeps stopped semantics when range lines precede a stopped phase', async () => {
    const child = fakeSpeakChild();
    const seen = [];
    const session = startFakeSpeak(child, { onRange: (range) => seen.push(range) });
    child.stdout.emit('data', startedLine + rangeLine(0, 1));
    await session.started;
    child.stdout.emit(
      'data',
      '{"command":"speak","ok":true,"phase":"stopped","startLatencyMs":90,"durationMs":300}\n'
    );
    child.emit('close', 0);
    const finished = await session.finished;
    assert.equal(finished.json.phase, 'stopped');
    assert.equal(seen.length, 1);
  });
});
