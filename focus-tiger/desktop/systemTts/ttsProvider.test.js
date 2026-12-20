/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  SYSTEM_TTS_PROBE_SAMPLES,
  createTtsProvider,
  mapTtsFailureReason
} from './ttsProvider.js';

const mainSrc = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'main.js'),
  'utf8'
);

function sourceBetween(startMarker, endMarker) {
  const start = mainSrc.indexOf(startMarker);
  const end = mainSrc.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, `missing markers ${startMarker} / ${endMarker}`);
  return mainSrc.slice(start, end);
}

describe('systemTts lab probe window', () => {
  it('denies companion preload before either lab probe window opens', () => {
    assert.match(mainSrc, /registerLabProbeCompanionDenied/);
    assert.match(
      mainSrc,
      /function registerLabProbeCompanionDenied\(\) \{\s*ipcMain\.on\('desktop:companion-allowed', \(event\) => \{\s*event\.returnValue = false;/
    );
    for (const marker of ['if (isSystemTtsProbeMode()) {', 'if (isVoiceInputProbeMode()) {']) {
      const block = sourceBetween(marker, 'createMainWindow()');
      assert.match(block, /registerLabProbeCompanionDenied\(\)/);
    }
  });
});

describe('systemTts ttsProvider', () => {
  it('uses the system default speech rate without a slowdown offset', () => {
    const helperSrc = fs.readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        '..',
        'native',
        'macos-speech-helper.swift'
      ),
      'utf8'
    );
    assert.match(helperSrc, /func defaultSpeakRate/);
    assert.match(helperSrc, /return AVSpeechUtteranceDefaultSpeechRate/);
    assert.doesNotMatch(
      helperSrc,
      /AVSpeechUtteranceDefaultSpeechRate\s*-\s*0\.08/
    );
  });

  it('ships EN/JA probe samples', () => {
    assert.equal(SYSTEM_TTS_PROBE_SAMPLES['en-US'], 'Return to a single breath.');
    assert.equal(SYSTEM_TTS_PROBE_SAMPLES['ja-JP'], '一つの呼吸に戻りましょう。');
  });

  it('maps voice_unavailable to user-facing copy', () => {
    assert.match(
      mapTtsFailureReason({ error: 'voice_unavailable' }),
      /No system voice/
    );
  });

  it('interrupts an in-flight speak session when a new one starts', async () => {
    let stopCalls = 0;
    let speakCalls = 0;
    const provider = createTtsProvider({
      startSpeak: () => {
        speakCalls += 1;
        if (speakCalls === 1) {
          return {
            child: {
              stdin: { write() {}, destroyed: false },
              killed: false
            },
            started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
            finished: new Promise(() => {})
          };
        }
        return {
          child: {
            stdin: { write() {}, destroyed: false },
            killed: false
          },
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: Promise.resolve({
            ok: true,
            json: { ok: true, phase: 'finished', startLatencyMs: 10, durationMs: 20 }
          })
        };
      },
      stopSpeak: () => {
        stopCalls += 1;
        return true;
      }
    });
    void provider.speak('en-US', 'first line');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const result = await provider.speak('en-US', 'second line');
    assert.equal(stopCalls, 1);
    assert.equal(speakCalls, 2);
    assert.equal(result.ok, true);
  });
});

describe('systemTts ttsProvider onRange', () => {
  function deferred() {
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    return { promise, resolve };
  }

  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  function fakeChild() {
    return { stdin: { write() {}, destroyed: false }, killed: false };
  }

  function range(location) {
    return {
      command: 'speak',
      ok: true,
      phase: 'range',
      location,
      length: 1,
      charCount: 10,
      elapsedMs: 100 + location
    };
  }

  it('passes onRange through to startSpeak and forwards ranges of the active session', async () => {
    const calls = [];
    const finish = deferred();
    let rangeCb = null;
    const seen = [];
    const provider = createTtsProvider({
      onRange: (r) => seen.push(r.location),
      startSpeak: (...args) => {
        calls.push(args);
        rangeCb = args[3]?.onRange || null;
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: finish.promise
        };
      },
      stopSpeak: () => true
    });
    const speaking = provider.speak('en-US', 'hello there');
    await tick();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'hello there');
    assert.equal(calls[0][1], 'en-US');
    assert.equal(calls[0][2], null);
    assert.equal(typeof rangeCb, 'function');
    rangeCb(range(0));
    rangeCb(range(1));
    finish.resolve({ ok: true, json: { ok: true, phase: 'finished', durationMs: 20 } });
    const result = await speaking;
    assert.equal(result.ok, true);
    assert.deepEqual(seen, [0, 1]);
    rangeCb(range(2));
    assert.deepEqual(seen, [0, 1], 'ranges after the session finished are dropped');
  });

  it('keeps the original startSpeak call shape when no onRange is configured', async () => {
    const calls = [];
    const provider = createTtsProvider({
      startSpeak: (...args) => {
        calls.push(args);
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
        };
      }
    });
    const result = await provider.speak('en-US', 'plain');
    assert.equal(result.ok, true);
    assert.equal(calls[0].length, 2);
  });

  it('drops ranges from a superseded session when a new speak starts', async () => {
    const rangeCbs = [];
    const finishes = [];
    const seen = [];
    const provider = createTtsProvider({
      onRange: (r) => seen.push(r.location),
      startSpeak: (...args) => {
        rangeCbs.push(args[3].onRange);
        const finish = deferred();
        finishes.push(finish);
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: finish.promise
        };
      },
      stopSpeak: () => true
    });
    const first = provider.speak('en-US', 'first line');
    await tick();
    rangeCbs[0](range(0));
    const second = provider.speak('en-US', 'second line');
    await tick();
    // The interrupted helper exits with `stopped`; its speak() then reports superseded.
    finishes[0].resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    const firstResult = await first;
    assert.equal(firstResult.superseded, true);
    rangeCbs[0](range(1));
    rangeCbs[1](range(5));
    await tick();
    rangeCbs[0](range(2));
    rangeCbs[1](range(6));
    finishes[1].resolve({ ok: true, json: { ok: true, phase: 'finished' } });
    const secondResult = await second;
    assert.equal(secondResult.ok, true);
    assert.deepEqual(seen, [0, 5, 6]);
  });

  it('drops ranges after stop() while keeping the stop result semantics', async () => {
    const finish = deferred();
    let rangeCb = null;
    const seen = [];
    const provider = createTtsProvider({
      onRange: (r) => seen.push(r.location),
      startSpeak: (...args) => {
        rangeCb = args[3].onRange;
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: finish.promise
        };
      },
      stopSpeak: () => true
    });
    const speaking = provider.speak('en-US', 'stop me');
    await tick();
    rangeCb(range(0));
    const stopping = provider.stop();
    rangeCb(range(1));
    finish.resolve({ ok: true, json: { ok: true, phase: 'stopped', durationMs: 5 } });
    const stopResult = await stopping;
    const speakResult = await speaking;
    rangeCb(range(2));
    assert.equal(stopResult.ok, true);
    assert.equal(stopResult.phase, 'stopped');
    assert.equal(stopResult.superseded, undefined);
    assert.equal(speakResult.phase, 'stopped');
    assert.deepEqual(seen, [0]);
  });

  it('isolates onRange consumer errors from the speak result', async () => {
    let rangeCb = null;
    const provider = createTtsProvider({
      onRange: () => {
        throw new Error('renderer gone');
      },
      startSpeak: (...args) => {
        rangeCb = args[3].onRange;
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
        };
      }
    });
    const speaking = provider.speak('en-US', 'boom');
    await tick();
    assert.doesNotThrow(() => rangeCb(range(0)));
    const result = await speaking;
    assert.equal(result.ok, true);
  });
});

describe('systemTts ttsProvider onStatus', () => {
  function deferred() {
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    return { promise, resolve };
  }
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  const fakeChild = () => ({ stdin: { write() {}, destroyed: false }, killed: false });
  const range = (location) => ({ command: 'speak', ok: true, phase: 'range', location, length: 1, charCount: 10, elapsedMs: 100 });

  it('pushes speaking before startSpeak runs and before the first range, then done once', async () => {
    const events = [];
    const finish = deferred();
    let rangeCb = null;
    const provider = createTtsProvider({
      onStatus: (s) => events.push('status:' + s.status),
      onRange: (r) => events.push('range:' + r.location),
      startSpeak: (...args) => {
        events.push('startSpeak');
        rangeCb = args[3].onRange;
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 10 }),
          finished: finish.promise
        };
      },
      stopSpeak: () => true
    });
    const speaking = provider.speak('en-US', 'hello');
    assert.deepEqual(events, ['status:speaking', 'startSpeak']);
    await tick();
    rangeCb(range(0));
    finish.resolve({ ok: true, json: { ok: true, phase: 'finished' } });
    const result = await speaking;
    assert.equal(result.ok, true);
    assert.deepEqual(events, ['status:speaking', 'startSpeak', 'range:0', 'status:done']);
  });

  it('pushes done only once when stop() and speak() both settle the same session', async () => {
    const statuses = [];
    const finish = deferred();
    const provider = createTtsProvider({
      onStatus: (s) => statuses.push(s.status),
      onRange: () => {},
      startSpeak: () => ({
        child: fakeChild(),
        started: Promise.resolve({ ok: true, phase: 'started' }),
        finished: finish.promise
      }),
      stopSpeak: () => true
    });
    const speaking = provider.speak('en-US', 'stop me');
    await tick();
    const stopping = provider.stop();
    finish.resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    await stopping;
    await speaking;
    assert.deepEqual(statuses, ['speaking', 'done']);
  });

  it('pushes error when speech fails to start and when the helper fails', async () => {
    const statuses = [];
    const provider = createTtsProvider({
      onStatus: (s) => statuses.push(s.status),
      startSpeak: () => ({
        child: fakeChild(),
        started: Promise.resolve({ ok: false, error: 'speak_never_started' }),
        finished: Promise.resolve({ ok: false, json: {} })
      })
    });
    const result = await provider.speak('en-US', 'nope');
    assert.equal(result.ok, false);
    assert.deepEqual(statuses, ['speaking', 'error']);

    const statuses2 = [];
    const throwing = createTtsProvider({
      onStatus: (s) => statuses2.push(s.status),
      startSpeak: () => {
        throw new Error('spawn failed');
      }
    });
    const r2 = await throwing.speak('en-US', 'boom');
    assert.equal(r2.ok, false);
    assert.deepEqual(statuses2, ['speaking', 'error']);
  });

  it('a new speak announces speaking again after interrupting, and the old session does not overwrite it', async () => {
    const statuses = [];
    const finishes = [];
    const provider = createTtsProvider({
      onStatus: (s) => statuses.push(s.status),
      onRange: () => {},
      startSpeak: () => {
        const finish = deferred();
        finishes.push(finish);
        return {
          child: fakeChild(),
          started: Promise.resolve({ ok: true, phase: 'started' }),
          finished: finish.promise
        };
      },
      stopSpeak: () => true
    });
    const first = provider.speak('en-US', 'first');
    await tick();
    const second = provider.speak('en-US', 'second');
    await tick();
    finishes[0].resolve({ ok: true, json: { ok: true, phase: 'stopped' } });
    assert.equal((await first).superseded, true);
    assert.deepEqual(statuses, ['speaking', 'speaking']);
    finishes[1].resolve({ ok: true, json: { ok: true, phase: 'finished' } });
    assert.equal((await second).ok, true);
    assert.deepEqual(statuses, ['speaking', 'speaking', 'done']);
  });

  it('isolates onStatus consumer errors from the speak result', async () => {
    const provider = createTtsProvider({
      onStatus: () => {
        throw new Error('renderer gone');
      },
      startSpeak: () => ({
        child: fakeChild(),
        started: Promise.resolve({ ok: true, phase: 'started' }),
        finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
      })
    });
    const result = await provider.speak('en-US', 'boom');
    assert.equal(result.ok, true);
    assert.equal(result.status, 'done');
  });

  it('stays backward compatible when no onStatus is configured', async () => {
    const provider = createTtsProvider({
      onStatus: 'not a function',
      startSpeak: () => ({
        child: fakeChild(),
        started: Promise.resolve({ ok: true, phase: 'started' }),
        finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
      })
    });
    const result = await provider.speak('en-US', 'plain');
    assert.equal(result.ok, true);
    assert.equal(provider.snapshot().status, 'done');
  });
});
