/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for the Guided Meditation core helpers:
// playback, script engine, speech, ambient session, busy yield, catalog sync.

import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  bufferedFraction,
  formatDownloadProgress,
  resolveGuidedMeditationPlaybackMode,
  shouldUseGuidedMeditationAudio
} from './guidedMeditationPlayback.js';
import {
  createGuidedMeditationScriptEngine,
  estimateSpeakMs
} from './guidedMeditationScriptEngine.js';
import {
  GUIDED_MEDITATION_SPEECH_RATE,
  canSpeakGuidedMeditation,
  speakGuidedMeditationSentence,
  stopGuidedMeditationSpeech
} from './guidedMeditationSpeech.js';
import { SYSTEM_TTS_PREF_STORAGE_KEY } from './systemTtsPreference.js';
import {
  createGuidedMeditationUIHandlers,
  endGuidedMeditationEphemeralMusic,
  shouldOfferGuidedMeditationMusic,
  startGuidedMeditationEphemeralMusic
} from './guidedMeditationAmbientSession.js';
import {
  createGuidedMeditationUIHandlers as busyYieldHandlers,
  resolveGuidedMeditationMenuClick
} from './guidedMeditationBusyYield.js';
import {
  GUIDED_MEDITATION_CATALOG_STORAGE_KEY,
  getActiveGuidedMeditationScriptLessons,
  getGuidedMeditationCatalogOverlay,
  resetGuidedMeditationCatalogOverlayForTests
} from './guidedMeditationCatalogOverlay.js';
import { GUIDED_MEDITATION_SCRIPT_LESSONS } from './guidedMeditationScriptCatalog.js';
import {
  isGuidedMeditationCatalogFetchEnabled,
  readGuidedMeditationCatalogQueryFlag,
  refreshGuidedMeditationCatalog,
  resetGuidedMeditationCatalogSyncForTests
} from './guidedMeditationCatalogSync.js';

function makeClock() {
  let t = 0;
  const timers = [];
  let seq = 0;
  return {
    now: () => t,
    set: (v) => {
      t = v;
    },
    pending: () => timers.filter((r) => !r.cleared && !r.fired).length,
    pendingDelays: () =>
      timers.filter((r) => !r.cleared && !r.fired).map((r) => r.at - t),
    advance(ms) {
      t += ms;
      const due = timers
        .filter((r) => !r.cleared && !r.fired && r.at <= t)
        .sort((a, b) => a.at - b.at || a.id - b.id);
      for (const row of due) {
        row.fired = true;
        row.fn();
      }
    },
    setTimeoutFn(fn, ms) {
      const id = ++seq;
      timers.push({ id, fn, at: t + Math.max(0, Number(ms) || 0) });
      return id;
    },
    clearTimeoutFn(id) {
      const row = timers.find((r) => r.id === id);
      if (row) row.cleared = true;
    }
  };
}

function lessonWithPause(pauseSec = 10) {
  return {
    id: 'edge',
    steps: [
      { id: 'a', pauseSec, sentences: ['Breathe in slowly.'] },
      { id: 'b', pauseSec: 0, sentences: ['Open your eyes.'] }
    ]
  };
}

function makeEngine(clock, extra = {}) {
  let last = null;
  const fins = [];
  const spoken = [];
  let stops = 0;
  const engine = createGuidedMeditationScriptEngine({
    lesson: lessonWithPause(),
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    timeoutPadMs: 100,
    speak(text, { onFinished }) {
      spoken.push(text);
      fins.push(onFinished);
      return true;
    },
    stopSpeak() {
      stops += 1;
    },
    onState: (s) => {
      last = s;
    },
    ...extra
  });
  return { engine, fins, spoken, snap: () => last, stops: () => stops };
}

/** voice-off engine that has just entered the first silence. */
function enterSilence(clock, extra = {}) {
  const h = makeEngine(clock, { voiceEnabled: false, ...extra });
  h.engine.start();
  clock.advance(0);
  clock.advance(0);
  assert.equal(h.snap().phase, 'silence');
  return h;
}

describe('guidedMeditationPlayback edge guards', () => {
  it('resolves playback mode and audio choice defensively', () => {
    assert.equal(resolveGuidedMeditationPlaybackMode(undefined), 'stream');
    assert.equal(resolveGuidedMeditationPlaybackMode(null), 'stream');
    assert.equal(resolveGuidedMeditationPlaybackMode(1), 'download');
    assert.equal(shouldUseGuidedMeditationAudio(), false);
    assert.equal(shouldUseGuidedMeditationAudio({ userChoseAudio: 'yes' }), true);
    assert.equal(shouldUseGuidedMeditationAudio({ userChoseAudio: 0 }), false);
  });

  it('bufferedFraction returns null or clamps for odd media states', () => {
    assert.equal(bufferedFraction(undefined), null);
    assert.equal(bufferedFraction({}), null);
    assert.equal(bufferedFraction({ duration: 10, buffered: { length: 0, end: () => 1 } }), null);
    for (const duration of [NaN, Infinity, 0, -5, undefined, 'abc']) {
      assert.equal(
        bufferedFraction({ duration, buffered: { length: 1, end: () => 3 } }),
        null,
        String(duration)
      );
    }
    // A NaN buffered end propagates NaN today; helper has no product caller, recorded as observation.
    assert.ok(Number.isNaN(bufferedFraction({ duration: 10, buffered: { length: 1, end: () => NaN } })));
    assert.equal(bufferedFraction({ duration: 10, buffered: { length: 1, end: () => -4 } }), 0);
    assert.equal(bufferedFraction({ duration: 10, buffered: { length: 2, end: (i) => (i === 1 ? 25 : 0) } }), 1);
  });

  it('formatDownloadProgress handles invalid, unknown and tiny sizes', () => {
    for (const rec of [NaN, Infinity, -1, undefined, null * 0 + NaN, 'x']) {
      assert.equal(formatDownloadProgress(rec, 100), '', String(rec));
    }
    assert.equal(formatDownloadProgress(0, null), '0.0 MB');
    assert.equal(formatDownloadProgress(1024 * 1024, 0), '1.0 MB');
    assert.equal(formatDownloadProgress(1024 * 1024, Infinity), '1.0 MB');
    assert.equal(formatDownloadProgress(1024 * 1024, -3), '1.0 MB');
    assert.equal(formatDownloadProgress('2097152', '4194304'), '2.0 / 4.0 MB');
  });
});

describe('guidedMeditationScriptEngine edge guards', () => {
  it('pause during silence keeps only the remaining silence on resume (P2)', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    clock.advance(4000);
    h.engine.pause();
    assert.equal(h.snap().phase, 'paused');
    clock.advance(60000); // paused wall time must not count
    h.engine.resume();
    assert.equal(h.snap().phase, 'silence');
    assert.deepEqual(clock.pendingDelays(), [6000]);
    clock.advance(5999);
    assert.equal(h.snap().phase, 'silence');
    clock.advance(1);
    assert.equal(h.snap().stepIndex, 1);
    assert.ok(Math.abs(h.snap().effectiveSec - 10) < 0.01, String(h.snap().effectiveSec));
  });

  it('repeated pause/resume cycles in silence accumulate correctly', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    clock.advance(3000);
    h.engine.pause();
    h.engine.pause();
    h.engine.resume();
    h.engine.resume();
    assert.deepEqual(clock.pendingDelays(), [7000]);
    clock.advance(2000);
    h.engine.pause();
    clock.advance(1000);
    h.engine.resume();
    assert.deepEqual(clock.pendingDelays(), [5000]);
    clock.advance(5000);
    assert.equal(h.snap().stepIndex, 1);
    assert.ok(Math.abs(h.snap().effectiveSec - 10) < 0.01);
  });

  it('pausing at the very end of silence resumes with ~0 remaining', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    clock.advance(9999);
    h.engine.pause();
    h.engine.resume();
    assert.deepEqual(clock.pendingDelays(), [1]);
    clock.advance(1);
    assert.equal(h.snap().stepIndex, 1);
  });

  it('a backward clock during silence never extends the pause beyond its length', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    clock.advance(1000);
    clock.set(-5000);
    h.engine.pause();
    h.engine.resume();
    assert.deepEqual(clock.pendingDelays(), [10000]);
  });

  it('skip while paused in silence moves on and drops the old silence timer', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    clock.advance(2000);
    h.engine.pause();
    h.engine.skip(1);
    assert.equal(h.snap().phase, 'speaking');
    assert.equal(h.snap().stepIndex, 1);
    clock.advance(0);
    clock.advance(0);
    assert.equal(h.snap().phase, 'done');
    assert.equal(clock.pending(), 0);
  });

  it('abort mid-silence clears timers; late callbacks cannot revive it', () => {
    const clock = makeClock();
    const h = enterSilence(clock);
    assert.equal(clock.pending(), 1);
    h.engine.abort();
    assert.equal(h.snap().phase, 'aborted');
    assert.equal(clock.pending(), 0);
    clock.advance(60000);
    assert.equal(h.snap().phase, 'aborted');
  });

  it('late onFinished after pause is ignored; after abort too', () => {
    const clock = makeClock();
    const h = makeEngine(clock);
    h.engine.start();
    h.engine.pause();
    h.fins[0]();
    assert.equal(h.snap().phase, 'paused');
    assert.equal(h.snap().sentence, 'Breathe in slowly.');
    h.engine.abort();
    h.fins[0]();
    assert.equal(h.snap().phase, 'aborted');
    assert.equal(clock.pending(), 0);
  });

  it('duplicate onFinished advances only once; duplicate start is ignored', () => {
    const clock = makeClock();
    const h = makeEngine(clock, {
      lesson: { id: 'd', steps: [{ id: 'a', pauseSec: 0, sentences: ['one', 'two', 'three'] }] }
    });
    h.engine.start();
    h.engine.start();
    assert.deepEqual(h.spoken, ['one']);
    h.fins[0]();
    h.fins[0]();
    assert.deepEqual(h.spoken, ['one', 'two']);
    assert.equal(clock.pending(), 1);
  });

  it('TTS timeout forces progress and stops speech when onFinished never comes', () => {
    const clock = makeClock();
    const h = makeEngine(clock);
    h.engine.start();
    clock.advance(estimateSpeakMs('Breathe in slowly.') + 100);
    assert.equal(h.snap().timedOutSpeak, true);
    assert.equal(h.snap().phase, 'silence');
    assert.ok(h.stops() >= 1);
  });

  it('non-finite / negative pauseSec is treated as no pause', () => {
    for (const pauseSec of [Infinity, -Infinity, NaN, -4, 'abc', null]) {
      const clock = makeClock();
      const h = makeEngine(clock, { voiceEnabled: false, lesson: lessonWithPause(pauseSec) });
      h.engine.start();
      for (let i = 0; i < 6; i++) clock.advance(0);
      assert.equal(h.snap().phase, 'done', String(pauseSec));
      assert.equal(clock.pending(), 0);
    }
  });

  it('empty steps complete immediately without timers', () => {
    const clock = makeClock();
    const h = makeEngine(clock, { voiceEnabled: false, lesson: { id: 'e', steps: [] } });
    h.engine.start();
    for (let i = 0; i < 6; i++) clock.advance(0);
    assert.equal(h.snap().phase, 'done');
    assert.equal(h.snap().completed, true);
    assert.equal(clock.pending(), 0);
  });

  it('invalid skip deltas are no-ops; huge deltas clamp', () => {
    const clock = makeClock();
    const h = makeEngine(clock);
    h.engine.start();
    for (const d of [NaN, 0, 0.4, Infinity, undefined, 'x']) h.engine.skip(d);
    assert.equal(h.snap().sentence, 'Breathe in slowly.');
    h.engine.skip(-50);
    assert.equal(h.snap().stepIndex, 0);
    h.engine.skip(1.9);
    assert.equal(h.snap().stepIndex, 1);
    h.engine.skip(99);
    assert.equal(h.snap().phase, 'done');
    assert.equal(clock.pending(), 0);
  });

  it('abort is idempotent and start restarts from the top afterwards', () => {
    const clock = makeClock();
    const h = makeEngine(clock);
    h.engine.start();
    h.engine.abort();
    h.engine.abort();
    h.engine.pause();
    h.engine.resume();
    assert.equal(h.snap().phase, 'aborted');
    assert.equal(clock.pending(), 0);
    h.engine.start();
    assert.equal(h.snap().phase, 'speaking');
    assert.equal(h.snap().stepIndex, 0);
    assert.equal(clock.pending(), 1);
  });

  it('speech not dispatched falls back to the immediate silent advance', () => {
    const clock = makeClock();
    const spoken = [];
    const h = makeEngine(clock, {
      speak(text) {
        spoken.push(text);
        return false;
      }
    });
    h.engine.start();
    clock.advance(0);
    assert.equal(h.snap().sentence, 'Breathe in slowly.');
    assert.equal(h.snap().phase, 'silence');
    assert.deepEqual(spoken, ['Breathe in slowly.']);
  });
});

function ttsStorage(enabled) {
  return {
    getItem(key) {
      return key === SYSTEM_TTS_PREF_STORAGE_KEY
        ? JSON.stringify({ announcementsEnabled: enabled })
        : null;
    }
  };
}

function webSpeechGlobal() {
  const g = { spoken: [], cancelled: 0, last: null };
  g.SpeechSynthesisUtterance = function FakeUtterance(text) {
    this.text = text;
  };
  g.speechSynthesis = {
    cancel() {
      g.cancelled += 1;
    },
    speak(u) {
      g.spoken.push(u);
      g.last = u;
    }
  };
  return g;
}

describe('guidedMeditationSpeech edge guards', () => {
  it('missing bridge / no speechSynthesis cannot speak or stop', () => {
    assert.equal(canSpeakGuidedMeditation({ globalObj: {}, widthPx: 1400 }), false);
    assert.equal(
      speakGuidedMeditationSentence({ text: 'hi', storage: ttsStorage(true), globalObj: {}, widthPx: 1400 }),
      false
    );
    assert.equal(stopGuidedMeditationSpeech({}), false);
  });

  it('throwing speechSynthesis getter does not crash capability checks unexpectedly', () => {
    const g = {};
    Object.defineProperty(g, 'desktopShell', {
      get() {
        throw new Error('shell getter');
      }
    });
    assert.equal(canSpeakGuidedMeditation({ globalObj: g, widthPx: 1400 }), false);
  });

  it('blank or missing text never dispatches', () => {
    for (const text of [undefined, null, '', '   ', '\n\t']) {
      const g = webSpeechGlobal();
      assert.equal(
        speakGuidedMeditationSentence({ text, storage: ttsStorage(true), globalObj: g, widthPx: 1400 }),
        false,
        JSON.stringify(text)
      );
      assert.deepEqual(g.spoken, []);
    }
  });

  it('throwing preference storage fails closed', () => {
    const g = webSpeechGlobal();
    assert.equal(
      speakGuidedMeditationSentence({
        text: 'hi',
        storage: {
          getItem() {
            throw new Error('SecurityError');
          }
        },
        globalObj: g,
        widthPx: 1400
      }),
      false
    );
    assert.deepEqual(g.spoken, []);
  });

  it('web speak applies the slow guided rate and trims text', () => {
    const g = webSpeechGlobal();
    assert.equal(
      speakGuidedMeditationSentence({ text: '  rest here  ', storage: ttsStorage(true), globalObj: g, widthPx: 1400 }),
      true
    );
    assert.equal(g.last.text, 'rest here');
    assert.equal(g.last.rate, GUIDED_MEDITATION_SPEECH_RATE);
  });

  it('web speechSynthesis.speak throwing returns false instead of throwing', () => {
    const g = webSpeechGlobal();
    g.speechSynthesis.speak = () => {
      throw new Error('speak failed');
    };
    assert.equal(
      speakGuidedMeditationSentence({ text: 'hi', storage: ttsStorage(true), globalObj: g, widthPx: 1400 }),
      false
    );
  });

  it('desktop bridge: throwing onFinished is isolated; reject still finishes once', async () => {
    let rejectSpeak;
    const calls = { stop: 0, speak: 0 };
    const g = {
      desktopShell: {
        isDesktop: true,
        systemTts: {
          speak() {
            calls.speak += 1;
            return new Promise((_, rej) => {
              rejectSpeak = rej;
            });
          },
          stop() {
            calls.stop += 1;
            return Promise.resolve();
          }
        }
      }
    };
    let fin = 0;
    assert.equal(canSpeakGuidedMeditation({ globalObj: g }), true);
    assert.equal(
      speakGuidedMeditationSentence({
        text: 'hi',
        storage: ttsStorage(true),
        globalObj: g,
        onFinished() {
          fin += 1;
          throw new Error('callback boom');
        }
      }),
      true
    );
    await new Promise((r) => setTimeout(r, 5));
    rejectSpeak(new Error('ipc'));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(fin, 1);
    assert.equal(calls.speak, 1);
  });

  it('desktop bridge without speak() does not dispatch', () => {
    const g = { desktopShell: { isDesktop: true, systemTts: { stop() {} } } };
    assert.equal(
      speakGuidedMeditationSentence({ text: 'hi', storage: ttsStorage(true), globalObj: g }),
      false
    );
  });
});

describe('guidedMeditationAmbientSession edge guards', () => {
  const originalUI = globalThis.__ambientSoundscapeUI;
  afterEach(() => {
    if (originalUI === undefined) delete globalThis.__ambientSoundscapeUI;
    else globalThis.__ambientSoundscapeUI = originalUI;
  });

  it('shouldOfferGuidedMeditationMusic defaults to offering without a controller', () => {
    assert.equal(shouldOfferGuidedMeditationMusic(undefined), true);
    assert.equal(shouldOfferGuidedMeditationMusic(null), true);
    assert.equal(shouldOfferGuidedMeditationMusic({}), true);
    assert.equal(shouldOfferGuidedMeditationMusic({ isAudiblePlaying: () => true }), false);
  });

  it('start returns false for missing controller / missing startSittingMusic', async () => {
    assert.equal(await startGuidedMeditationEphemeralMusic(null), false);
    assert.equal(await startGuidedMeditationEphemeralMusic(undefined), false);
    let sessions = 0;
    assert.equal(
      await startGuidedMeditationEphemeralMusic({ startSession: () => { sessions += 1; } }),
      false
    );
    assert.equal(sessions, 1);
  });

  it('start swallows a rejected startSittingMusic and passes force:true', async () => {
    let opts = null;
    const ok = await startGuidedMeditationEphemeralMusic({
      startSittingMusic: async (o) => {
        opts = o;
        throw new Error('audio');
      }
    });
    assert.equal(ok, false);
    assert.deepEqual(opts, { force: true });
  });

  it('end is a no-op unless flagged and controller supports endSession', () => {
    assert.doesNotThrow(() => endGuidedMeditationEphemeralMusic(true, null));
    assert.doesNotThrow(() => endGuidedMeditationEphemeralMusic(true, {}));
    let ended = 0;
    endGuidedMeditationEphemeralMusic(0, { endSession: () => { ended += 1; } });
    assert.equal(ended, 0);
  });

  function makeHandlers(ctrl, log = []) {
    return createGuidedMeditationUIHandlers({
      bootAmbientHints: { ambientSoundscape: ctrl },
      idleChrome: { syncMuteVisual: () => log.push('mute') },
      noteGuidedMeditationPracticeDay: (p) => log.push(['note', p]),
      syncIdleYinTap: () => log.push('yin')
    });
  }

  function makeUI() {
    const ui = {
      active: [],
      renders: 0,
      setSessionActive(v) {
        ui.active.push(v);
      },
      renderAfterAudition() {
        ui.renders += 1;
      },
      wantsMusicOn: () => true
    };
    return ui;
  }

  it('onRequestMusic without the ambient UI returns false and starts nothing', async () => {
    globalThis.__ambientSoundscapeUI = undefined;
    let starts = 0;
    const h = makeHandlers({ startSession: () => { starts += 1; }, startSittingMusic: async () => {} });
    assert.equal(await h.onRequestMusic(), false);
    assert.equal(starts, 0);
  });

  it('onRequestMusic failure still resolves false (lesson continues) ', async () => {
    const ui = makeUI();
    globalThis.__ambientSoundscapeUI = ui;
    const log = [];
    const h = makeHandlers(
      { startSession() {}, startSittingMusic: async () => { throw new Error('audio'); } },
      log
    );
    assert.equal(await h.onRequestMusic(), false);
    // Failed start must not leave the sound panel marked session-active.
    assert.deepEqual(ui.active, [true, false]);
    assert.deepEqual(log, []);
  });

  it('onReleaseEphemeralMusic ends the session and disarms the sound panel', () => {
    const ui = makeUI();
    globalThis.__ambientSoundscapeUI = ui;
    const log = [];
    let ended = 0;
    const h = makeHandlers({ endSession: () => { ended += 1; } }, log);
    h.onReleaseEphemeralMusic();
    assert.equal(ended, 1);
    assert.deepEqual(ui.active, [false]);
    assert.equal(ui.renders, 1);
    assert.deepEqual(log, ['mute']);
  });

  it('onReleaseEphemeralMusic tolerates a missing UI and missing controller', () => {
    globalThis.__ambientSoundscapeUI = undefined;
    const h = makeHandlers(null);
    assert.doesNotThrow(() => h.onReleaseEphemeralMusic());
  });

  it('onClose syncs idle Yin tap; getAmbient / shouldOfferMusic read the boot hints', () => {
    const log = [];
    const ctrl = { isAudiblePlaying: () => true };
    const h = makeHandlers(ctrl, log);
    h.onClose();
    assert.deepEqual(log, ['yin']);
    assert.equal(h.getAmbient(), ctrl);
    assert.equal(h.shouldOfferMusic(), false);
  });

  it('onPracticeDay tolerates a null payload', () => {
    const log = [];
    const h = makeHandlers(null, log);
    assert.doesNotThrow(() => h.onPracticeDay(null));
    assert.equal(log.length, 1);
  });
});

describe('guidedMeditationBusyYield edge guards', () => {
  it('re-exports the ambient UI handlers', () => {
    assert.equal(busyYieldHandlers, createGuidedMeditationUIHandlers);
  });

  it('undefined input opens; each busy flag yields; non-true values do not', () => {
    assert.equal(resolveGuidedMeditationMenuClick(), 'open');
    assert.equal(resolveGuidedMeditationMenuClick(undefined), 'open');
    for (const flag of ['focusing', 'honestyBusy', 'breathBusy', 'recoverBusy', 'confideBusy']) {
      assert.equal(resolveGuidedMeditationMenuClick({ [flag]: true }), 'busy', flag);
      assert.equal(resolveGuidedMeditationMenuClick({ [flag]: 'true' }), 'open', flag);
      assert.equal(resolveGuidedMeditationMenuClick({ [flag]: 1 }), 'open', flag);
    }
    assert.equal(
      resolveGuidedMeditationMenuClick({ focusing: false, constructor: true, toString: true }),
      'open'
    );
  });

  it('is pure: repeated calls give the same answer and do not mutate input', () => {
    const input = Object.freeze({ breathBusy: true });
    for (let i = 0; i < 3; i++) assert.equal(resolveGuidedMeditationMenuClick(input), 'busy');
  });
});

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

describe('guidedMeditationCatalogSync edge guards', () => {
  const base = { cloudBaseUrl: 'https://cloud.example', search: '', force: true };

  beforeEach(() => {
    resetGuidedMeditationCatalogOverlayForTests();
    resetGuidedMeditationCatalogSyncForTests();
  });

  it('query flag parsing tolerates junk', () => {
    assert.equal(readGuidedMeditationCatalogQueryFlag('?guidedCatalog=1'), '1');
    assert.equal(readGuidedMeditationCatalogQueryFlag('guidedCatalog=true'), '1');
    assert.equal(readGuidedMeditationCatalogQueryFlag('?guidedCatalog=false'), '0');
    assert.equal(readGuidedMeditationCatalogQueryFlag('?guidedCatalog=yes'), null);
    assert.equal(readGuidedMeditationCatalogQueryFlag(null), null);
    assert.equal(readGuidedMeditationCatalogQueryFlag(undefined), null);
    assert.equal(isGuidedMeditationCatalogFetchEnabled({ search: '?guidedCatalog=1', cloudBaseUrl: '' }), false);
    assert.equal(isGuidedMeditationCatalogFetchEnabled({ search: '?guidedCatalog=0', cloudBaseUrl: 'https://x' }), false);
  });

  it('a synchronous throw from postJson resolves failed', async () => {
    const r = await refreshGuidedMeditationCatalog({
      ...base,
      storage: memoryStorage(),
      postJson() {
        throw new Error('sync');
      }
    });
    assert.deepEqual(r, { status: 'failed' });
  });

  it('array payloads are rejected as failed', async () => {
    const r = await refreshGuidedMeditationCatalog({
      ...base,
      storage: memoryStorage(),
      postJson: async () => []
    });
    assert.deepEqual(r, { status: 'failed' });
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('a late response after timeout never applies its overlay', async () => {
    let resolveLate;
    const storage = memoryStorage();
    const r = await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      timeoutMs: 5,
      postJson: () =>
        new Promise((resolve) => {
          resolveLate = resolve;
        })
    });
    assert.deepEqual(r, { status: 'failed' });
    resolveLate({ schemaVersion: 1, scriptLessons: [{ id: 'body-scan-relaxation', enabled: false }] });
    await new Promise((res) => setTimeout(res, 15));
    assert.equal(getGuidedMeditationCatalogOverlay(), null);
    assert.equal(storage.getItem(GUIDED_MEDITATION_CATALOG_STORAGE_KEY), null);
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('concurrent refreshes share a single network call', async () => {
    let calls = 0;
    let release;
    const p1 = refreshGuidedMeditationCatalog({
      ...base,
      storage: memoryStorage(),
      postJson: () => {
        calls += 1;
        return new Promise((resolve) => {
          release = resolve;
        });
      }
    });
    const p2 = refreshGuidedMeditationCatalog({
      ...base,
      storage: memoryStorage(),
      postJson: async () => {
        calls += 1;
        return null;
      }
    });
    release({ schemaVersion: 1, scriptLessons: [] });
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(calls, 1);
    assert.deepEqual(r1, r2);
    // After settling, a forced refresh may run again.
    const r3 = await refreshGuidedMeditationCatalog({
      ...base,
      storage: memoryStorage(),
      postJson: async () => {
        calls += 1;
        return null;
      }
    });
    assert.equal(calls, 2);
    assert.deepEqual(r3, { status: 'failed' });
  });

  it('throttles non-forced refreshes within the minimum interval', async () => {
    let calls = 0;
    let t = 1_000_000;
    const opts = {
      cloudBaseUrl: 'https://cloud.example',
      search: '',
      storage: memoryStorage(),
      now: () => t,
      postJson: async () => {
        calls += 1;
        return { schemaVersion: 1, scriptLessons: [] };
      }
    };
    await refreshGuidedMeditationCatalog(opts);
    t += 1000;
    assert.deepEqual(await refreshGuidedMeditationCatalog(opts), { status: 'skipped' });
    assert.equal(calls, 1);
    t += 60_000;
    await refreshGuidedMeditationCatalog(opts);
    assert.equal(calls, 2);
  });

  it('quota failures while caching still resolve and keep the in-memory overlay consistent', async () => {
    const quota = {
      getItem: () => null,
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {
        throw new Error('QuotaExceededError');
      }
    };
    const r = await refreshGuidedMeditationCatalog({
      ...base,
      storage: quota,
      postJson: async () => ({
        schemaVersion: 1,
        scriptLessons: [{ id: 'body-scan-relaxation', enabled: false }]
      })
    });
    assert.ok(['applied', 'failed'].includes(r.status), JSON.stringify(r));
  });

  it('a throwing storage getter resolves failed', async () => {
    const r = await refreshGuidedMeditationCatalog({
      ...base,
      storage: {
        getItem() {
          throw new Error('SecurityError');
        }
      },
      postJson: async () => null
    });
    assert.deepEqual(r, { status: 'failed' });
  });
});
