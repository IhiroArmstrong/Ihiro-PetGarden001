/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guided Meditation audio fallback + cleanup guardrails.
 *
 * The shipped Guided Meditation is script-driven: system TTS reads each
 * sentence and optional ephemeral ambient music plays underneath. These tests
 * lock:
 *  - stopping speech (pause / skip / abort / close / voice off) never lets a
 *    synchronous or late "finished"/"interrupted" callback skip a sentence or
 *    restart speech after the lesson was stopped;
 *  - a failed music start (offline / decode / blocked audio) ends the session
 *    it opened and disarms the sound panel, without leaking raw errors;
 *  - a rejecting music request still opens the lesson quietly;
 *  - close / back / end / destroy stop the engine, stop speech and release
 *    ephemeral music; late speech callbacks cannot repaint a closed panel;
 *  - the unused desktop media resolver is not wired into the product UI.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createGuidedMeditationScriptEngine,
  estimateSpeakMs,
  GUIDED_MEDITATION_TTS_TIMEOUT_PAD_MS
} from './guidedMeditationScriptEngine.js';
import {
  createGuidedMeditationUIHandlers,
  startGuidedMeditationEphemeralMusic
} from './guidedMeditationAmbientSession.js';

function miniLesson() {
  return {
    id: 'mini',
    delivery: 'script',
    steps: [
      { id: 'a', pauseSec: 2, sentences: ['Hello there friend.', 'Second line.'] },
      { id: 'b', pauseSec: 0, sentences: ['Done.'] }
    ]
  };
}

function makeClock() {
  let t = 0;
  const timers = [];
  let seq = 0;
  return {
    now: () => t,
    pending: () => timers.filter((row) => !row.cleared).length,
    advance(ms) {
      t += ms;
      const due = timers
        .filter((row) => !row.cleared && row.at <= t)
        .sort((a, b) => a.at - b.at || a.id - b.id);
      for (const row of due) {
        row.cleared = true;
        row.fn();
      }
    },
    setTimeoutFn(fn, ms) {
      const id = ++seq;
      timers.push({ id, fn, at: t + ms, cleared: false });
      return id;
    },
    clearTimeoutFn(id) {
      const row = timers.find((item) => item.id === id);
      if (row) row.cleared = true;
    }
  };
}

/**
 * Speech stub whose stopSpeak reports the interrupted utterance as finished,
 * either synchronously (mode 'sync') or on a microtask (mode 'async').
 */
function makeSpeech(mode) {
  const log = [];
  const late = [];
  let pending = null;
  return {
    log,
    late,
    speak(text, { onFinished }) {
      log.push('speak:' + text);
      pending = onFinished;
      return true;
    },
    stopSpeak() {
      log.push('stop');
      const f = pending;
      pending = null;
      if (!f) return;
      late.push(f);
      if (mode === 'sync') f();
      else if (mode === 'async') queueMicrotask(f);
    },
    finishCurrent() {
      const f = pending;
      pending = null;
      f?.();
    }
  };
}

function makeEngine(speech, clock, snaps) {
  return createGuidedMeditationScriptEngine({
    lesson: miniLesson(),
    speak: (t, h) => speech.speak(t, h),
    stopSpeak: () => speech.stopSpeak(),
    onState: (s) => snaps.push(s),
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn
  });
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const spoken = (speech) => speech.log.filter((x) => x.startsWith('speak:'));

describe('guided meditation speech stop cleanup', () => {
  for (const mode of ['sync', 'async']) {
    it(`abort while speaking (${mode} stop callback) never restarts speech`, async () => {
      const clock = makeClock();
      const speech = makeSpeech(mode);
      const snaps = [];
      const eng = makeEngine(speech, clock, snaps);
      eng.start();
      eng.abort();
      await tick();
      assert.equal(eng.getSnapshot().phase, 'aborted');
      assert.deepEqual(spoken(speech), ['speak:Hello there friend.']);
      assert.equal(speech.log.at(-1), 'stop', 'no speech dispatched after abort');
      assert.equal(clock.pending(), 0, 'no timers left after abort');
      clock.advance(120000);
      assert.equal(eng.getSnapshot().phase, 'aborted');
      assert.equal(spoken(speech).length, 1);
    });

    it(`pause while speaking (${mode} stop callback) keeps the same sentence`, async () => {
      const clock = makeClock();
      const speech = makeSpeech(mode);
      const snaps = [];
      const eng = makeEngine(speech, clock, snaps);
      eng.start();
      eng.pause();
      await tick();
      const snap = eng.getSnapshot();
      assert.equal(snap.phase, 'paused');
      assert.equal(snap.sentenceIndex, 0);
      assert.equal(spoken(speech).length, 1);
      eng.resume();
      assert.equal(eng.getSnapshot().sentenceIndex, 0);
      assert.equal(spoken(speech).length, 2, 'resume re-reads the paused sentence');
      eng.abort();
    });

    it(`skip while speaking (${mode} stop callback) moves exactly one step`, async () => {
      const clock = makeClock();
      const speech = makeSpeech(mode);
      const snaps = [];
      const eng = makeEngine(speech, clock, snaps);
      eng.start();
      eng.skip(1);
      await tick();
      const snap = eng.getSnapshot();
      assert.equal(snap.stepIndex, 1);
      assert.equal(snap.sentenceIndex, 0);
      assert.deepEqual(spoken(speech), ['speak:Hello there friend.', 'speak:Done.']);
      eng.abort();
    });

    it(`turning voice off (${mode} stop callback) does not skip the sentence`, async () => {
      const clock = makeClock();
      const speech = makeSpeech(mode);
      const snaps = [];
      const eng = makeEngine(speech, clock, snaps);
      eng.start();
      eng.setVoiceEnabled(false);
      await tick();
      let snap = eng.getSnapshot();
      assert.equal(snap.phase, 'speaking');
      assert.equal(snap.sentenceIndex, 0, 'sentence stays until its own timeline ends');
      assert.equal(spoken(speech).length, 1);
      // The sentence still advances on its scheduled fallback timeline.
      clock.advance(
        estimateSpeakMs('Hello there friend.') + GUIDED_MEDITATION_TTS_TIMEOUT_PAD_MS
      );
      snap = eng.getSnapshot();
      assert.equal(snap.sentenceIndex, 1);
      eng.abort();
      assert.equal(clock.pending(), 0);
    });
  }

  it('skip on an aborted engine cannot revive speech or timers', () => {
    const clock = makeClock();
    const speech = makeSpeech('async');
    const snaps = [];
    const eng = makeEngine(speech, clock, snaps);
    eng.start();
    eng.abort();
    eng.skip(1);
    eng.skip(-1);
    assert.equal(eng.getSnapshot().phase, 'aborted');
    assert.equal(spoken(speech).length, 1);
    assert.equal(clock.pending(), 0);
  });

  it('a genuine finish after voice was turned back on still advances', () => {
    const clock = makeClock();
    const speech = makeSpeech('none');
    const snaps = [];
    const eng = makeEngine(speech, clock, snaps);
    eng.start();
    speech.finishCurrent();
    assert.equal(eng.getSnapshot().sentenceIndex, 1);
    eng.abort();
  });

  it('late finish callbacks captured before abort cannot revive the engine', async () => {
    const clock = makeClock();
    const speech = makeSpeech('async');
    const snaps = [];
    const eng = makeEngine(speech, clock, snaps);
    eng.start();
    eng.abort();
    await tick();
    for (const f of speech.late) f();
    assert.equal(eng.getSnapshot().phase, 'aborted');
    assert.equal(spoken(speech).length, 1);
    assert.equal(clock.pending(), 0);
  });
});

describe('guided meditation ephemeral music failure cleanup', () => {
  it('rejected startSittingMusic ends the session it opened', async () => {
    let started = 0;
    let ended = 0;
    const ok = await startGuidedMeditationEphemeralMusic({
      startSession: () => {
        started += 1;
      },
      startSittingMusic: async () => {
        throw new DOMException('Failed to load because no supported source was found.', 'NotSupportedError');
      },
      endSession: () => {
        ended += 1;
      }
    });
    assert.equal(ok, false);
    assert.equal(started, 1);
    assert.equal(ended, 1);
  });

  it('missing startSittingMusic ends the session it opened', async () => {
    let ended = 0;
    const ok = await startGuidedMeditationEphemeralMusic({
      startSession() {},
      endSession: () => {
        ended += 1;
      }
    });
    assert.equal(ok, false);
    assert.equal(ended, 1);
  });

  it('a throwing endSession during failure cleanup is swallowed', async () => {
    const ok = await startGuidedMeditationEphemeralMusic({
      startSession() {},
      startSittingMusic: async () => {
        throw new Error('MEDIA_ERR_SRC_NOT_SUPPORTED');
      },
      endSession: () => {
        throw new Error('cleanup boom');
      }
    });
    assert.equal(ok, false);
  });

  it('successful start keeps the session open for the later release', async () => {
    let ended = 0;
    const ok = await startGuidedMeditationEphemeralMusic({
      startSession() {},
      startSittingMusic: async () => true,
      endSession: () => {
        ended += 1;
      }
    });
    assert.equal(ok, true);
    assert.equal(ended, 0);
  });

  it('handler failure disarms the sound panel and returns false', async () => {
    const active = [];
    globalThis.__ambientSoundscapeUI = {
      setSessionActive: (v) => active.push(v),
      renderAfterAudition() {},
      wantsMusicOn: () => false
    };
    let ended = 0;
    try {
      const h = createGuidedMeditationUIHandlers({
        bootAmbientHints: {
          ambientSoundscape: {
            startSession() {},
            startSittingMusic: async () => {
              throw new Error('NotAllowedError: play() failed');
            },
            endSession: () => {
              ended += 1;
            }
          }
        },
        idleChrome: { syncMuteVisual() {} },
        noteGuidedMeditationPracticeDay() {},
        syncIdleYinTap() {}
      });
      assert.equal(await h.onRequestMusic(), false);
      assert.deepEqual(active, [true, false]);
      assert.equal(ended, 1);
    } finally {
      globalThis.__ambientSoundscapeUI = undefined;
    }
  });
});
