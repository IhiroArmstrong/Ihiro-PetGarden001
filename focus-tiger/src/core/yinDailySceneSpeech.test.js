/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  YIN_K2_SLICE,
  clearSixtySecondStarterVoicePending,
  consumeSixtySecondStarterVoicePending,
  createYinDailySceneVoice,
  isDeepFocusActive,
  markSixtySecondStarterVoicePending,
  planBreathLeadInCues,
  tYinK2Copy
} from './yinDailySceneSpeech.js';
import { createYinSceneLineSpeech } from './yinSceneLineSpeech.js';
import { setYinSpeaksWithYouEnabled } from './yinSpeaksWithYouPreference.js';
import { MICRO_RITUAL_BREATH_PHASE_MS } from './MicroRitual.js';

function createMemStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

function createDesktopGlobal() {
  return {
    desktopShell: {
      isDesktop: true,
      systemTts: {
        speak: async () => ({ ok: true }),
        stop: async () => ({ ok: true })
      }
    }
  };
}

/** Fake K1 speech instance recording calls. */
function fakeSpeech() {
  const log = [];
  let active = false;
  return {
    log,
    start(text) {
      log.push(['start', text]);
      active = true;
      return true;
    },
    startSequence(lines) {
      log.push(['seq', ...lines]);
      active = true;
      return true;
    },
    stop() {
      log.push(['stop']);
      active = false;
    },
    destroy() {
      active = false;
    },
    isActive() {
      return active;
    },
    finish() {
      active = false;
    }
  };
}

function fakeTimers() {
  const timers = [];
  return {
    timers,
    setTimer(fn, ms) {
      const t = { fn, ms, cleared: false };
      timers.push(t);
      return t;
    },
    clearTimer(t) {
      if (t) t.cleared = true;
    },
    runAll() {
      for (const t of timers) if (!t.cleared) t.fn();
    }
  };
}

describe('T127-K2 daily scene copy', () => {
  it('has EN / ZH / JA for every key and secular English', () => {
    const keys = Object.keys(YIN_K2_SLICE.en);
    assert.ok(keys.length >= 10);
    for (const loc of ['zh', 'ja']) {
      assert.deepEqual(Object.keys(YIN_K2_SLICE[loc]).sort(), keys.slice().sort());
    }
    const en = Object.values(YIN_K2_SLICE.en).join(' ');
    assert.doesNotMatch(en, /\b(god|pray|prayer|buddha|temple|sacred|holy|worship|religio)/i);
    assert.equal(tYinK2Copy('YIN_K2_ZEN_LISTEN', 'zh'), '听阿寅读');
    assert.equal(tYinK2Copy('YIN_K2_ZEN_LISTEN', 'en'), 'Listen to Yin');
  });
});

describe('T127-K2 starter welcome', () => {
  it('speaks one welcome line and the marker is consumed once', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech, getText: (k) => tYinK2Copy(k, 'en') });
    clearSixtySecondStarterVoicePending();
    assert.equal(consumeSixtySecondStarterVoicePending(), false);
    markSixtySecondStarterVoicePending(1000);
    assert.equal(consumeSixtySecondStarterVoicePending(1500), true);
    assert.equal(consumeSixtySecondStarterVoicePending(1500), false);
    markSixtySecondStarterVoicePending(1000);
    assert.equal(consumeSixtySecondStarterVoicePending(9000), false, 'stale marker ignored');
    assert.equal(voice.speakStarterWelcome(), true);
    assert.deepEqual(speech.log, [['start', tYinK2Copy('YIN_K2_STARTER_WELCOME', 'en')]]);
  });

  it('starter controller marks the pending starter before starting the breath', () => {
    const src = readFileSync(new URL('../ui/coldStartSixtySecondStarter.js', import.meta.url), 'utf8');
    const mark = src.indexOf('markSixtySecondStarterVoicePending();');
    const begin = src.indexOf('runtime.beginMicroRitualMinutes(SIXTY_SECOND_STARTER_MINUTES)');
    assert.ok(mark > 0 && begin > mark);
  });
});

describe('T127-K2 Daily Quiet Line click-to-listen', () => {
  it('toggles read / stop and never speaks by itself', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech });
    assert.equal(speech.log.length, 0, 'no auto-read');
    assert.equal(voice.toggleDailyQuote('One breath is already a return.'), 'started');
    assert.equal(voice.isDailyQuoteReading(), true);
    assert.equal(voice.toggleDailyQuote('One breath is already a return.'), 'stopped');
    assert.equal(voice.isDailyQuoteReading(), false);
    assert.deepEqual(speech.log.at(-1), ['stop']);
  });

  it('closing the card stops the reading (wiring source stops scene "zen")', () => {
    const src = readFileSync(new URL('../ui/yinDailySceneVoiceWiring.js', import.meta.url), 'utf8');
    assert.match(src, /zenWasOpen && !open\) voice\.stop\('zen'\)/);
    assert.doesNotMatch(src, /speakDailyQuoteOnOpen/);
  });
});

describe('T127-K2 breathing lead-in', () => {
  it('plans only the first two beats: inhale at 0, exhale one phase later', () => {
    const cues = planBreathLeadInCues({ getText: (k) => k });
    assert.equal(cues.length, 2);
    assert.equal(cues[0].atMs, 0);
    assert.equal(cues[1].atMs, MICRO_RITUAL_BREATH_PHASE_MS);
    assert.equal(cues[0].key, 'YIN_K2_BREATH_INHALE');
    assert.equal(cues[1].key, 'YIN_K2_BREATH_EXHALE');
  });

  it('speaks inhale then exhale, schedules nothing after beat two, leave cancels', () => {
    const speech = fakeSpeech();
    const timers = fakeTimers();
    const voice = createYinDailySceneVoice({
      speech,
      getText: (k) => k,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer
    });
    assert.equal(voice.startBreathLeadIn(), true);
    assert.deepEqual(speech.log, [['start', 'YIN_K2_BREATH_INHALE']]);
    assert.equal(timers.timers.length, 1);
    speech.finish();
    timers.runAll();
    assert.deepEqual(speech.log.at(-1), ['start', 'YIN_K2_BREATH_EXHALE']);
    assert.equal(timers.timers.length, 1, 'no third beat scheduled');
  });

  it('stop before the second beat cancels the pending exhale cue', () => {
    const speech = fakeSpeech();
    const timers = fakeTimers();
    const voice = createYinDailySceneVoice({
      speech,
      getText: (k) => k,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer
    });
    voice.startBreathLeadIn();
    voice.stop('breath');
    assert.equal(timers.timers[0].cleared, true);
    timers.runAll();
    assert.equal(speech.log.filter((e) => e[1] === 'YIN_K2_BREATH_EXHALE').length, 0);
  });

  it('does not revive the retired phase cue', () => {
    const src = readFileSync(new URL('./systemTtsAnnouncements.js', import.meta.url), 'utf8');
    const idx = src.indexOf('export function maybeSpeakBreathPhaseCue');
    assert.ok(idx > 0);
    assert.match(src.slice(idx, idx + 600), /return false/);
    const wiring = readFileSync(new URL('../ui/yinDailySceneVoiceWiring.js', import.meta.url), 'utf8');
    assert.doesNotMatch(wiring, /maybeSpeakBreathPhaseCue\(/);
  });
});

describe('T127-K2 collection & monthly review dedupe', () => {
  it('speaks a collection piece once per object per session', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech, getText: (k) => k });
    assert.equal(voice.speakCollectionAcquired('imprint:a'), true);
    speech.finish();
    assert.equal(voice.speakCollectionAcquired('imprint:a'), false);
    assert.equal(voice.speakCollectionAcquired('sku:collection.porcelain.qing-vase'), true);
    assert.equal(speech.log.length, 2);
    assert.deepEqual(speech.log[0], ['seq', 'YIN_K2_COLLECTION_LINE_1', 'YIN_K2_COLLECTION_LINE_2']);
  });

  it('monthly review speaks on each open, and wiring guards once per open', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech, getText: (k) => k });
    assert.equal(voice.speakMonthlyReviewOpened(), true);
    speech.finish();
    voice.stop('monthly');
    assert.equal(voice.speakMonthlyReviewOpened(), true);
    const src = readFileSync(new URL('../ui/yinDailySceneVoiceWiring.js', import.meta.url), 'utf8');
    assert.match(src, /if \(!monthlySpokenThisOpen\.get\(panel\)\)/);
    assert.match(src, /monthlySpokenThisOpen\.set\(panel, false\)/);
  });
});

describe('T127-K2 guardrails', () => {
  it('deep focus suppresses quote / collection / monthly but not the starter opening line', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech, getText: (k) => k, isFocusActive: () => true });
    assert.equal(voice.toggleDailyQuote('x'), 'silent');
    assert.equal(voice.speakCollectionAcquired('c1'), false);
    assert.equal(voice.speakMonthlyReviewOpened(), false);
    assert.equal(speech.log.length, 0);
    assert.equal(voice.speakStarterWelcome(), true);
  });

  it('reads deep focus from the HUD data-focusing flag', () => {
    const doc = (v) => ({ querySelector: () => (v == null ? null : { dataset: { focusing: v } }) });
    assert.equal(isDeepFocusActive(doc('1')), true);
    assert.equal(isDeepFocusActive(doc('0')), false);
    assert.equal(isDeepFocusActive(doc(null)), false);
  });

  it('never starts while another utterance (e.g. Confide reply) is active', () => {
    const speech = fakeSpeech();
    const voice = createYinDailySceneVoice({ speech, isOtherSpeaking: () => true });
    assert.equal(voice.speakStarterWelcome(), false);
    assert.equal(voice.speakMonthlyReviewOpened(), false);
    assert.equal(speech.log.length, 0);
  });

  it('Yin speaks with you OFF silences every K2 scene; ON restores (real K1 helper)', () => {
    const storage = createMemStorage();
    const spoken = [];
    let stops = 0;
    const mk = () =>
      createYinSceneLineSpeech({
        globalObj: createDesktopGlobal(),
        storage,
        getLocale: () => 'en',
        speak: (p) => {
          spoken.push(p.text);
          return true;
        },
        stop: () => {
          stops += 1;
        }
      });
    setYinSpeaksWithYouEnabled(storage, false);
    const off = createYinDailySceneVoice({ speech: mk(), storage, getText: (k) => k, isOtherSpeaking: () => false });
    assert.equal(off.speakStarterWelcome(), false);
    assert.equal(off.toggleDailyQuote('q'), 'silent');
    assert.equal(off.startBreathLeadIn(), false);
    assert.equal(off.speakMonthlyReviewOpened(), false);
    assert.equal(spoken.length, 0);

    setYinSpeaksWithYouEnabled(storage, true);
    const on = createYinDailySceneVoice({ speech: mk(), storage, getText: (k) => k, isOtherSpeaking: () => false });
    assert.equal(on.speakStarterWelcome(), true);
    assert.equal(spoken.length, 1);
    on.stop('starter');
    assert.equal(stops, 1, 'stop reaches the bridge so lip-sync closes');
    on.destroy();
    off.destroy();
  });

  it('ZH stays text-only and web (no desktop bridge) stays silent', () => {
    const storage = createMemStorage();
    const spoken = [];
    const zh = createYinDailySceneVoice({
      speech: createYinSceneLineSpeech({
        globalObj: createDesktopGlobal(),
        storage,
        getLocale: () => 'zh',
        speak: (p) => (spoken.push(p.text), true)
      }),
      isOtherSpeaking: () => false
    });
    assert.equal(zh.speakStarterWelcome(), false);
    const web = createYinDailySceneVoice({
      speech: createYinSceneLineSpeech({
        globalObj: {},
        storage,
        getLocale: () => 'en',
        speak: (p) => (spoken.push(p.text), true)
      }),
      isOtherSpeaking: () => false
    });
    assert.equal(web.toggleDailyQuote('q'), 'silent');
    assert.equal(spoken.length, 0);
  });

  it('welcome-back greeting is not duplicated: K2 never touches the reminder banner speech', () => {
    const banner = readFileSync(new URL('../ui/InAppReminderBannerUI.js', import.meta.url), 'utf8');
    assert.match(banner, /createYinRequiredLineSpeech/);
    assert.doesNotMatch(banner, /yinDailySceneSpeech|yinSceneLineSpeech/);
    for (const f of ['../ui/yinDailySceneVoiceWiring.js', './yinDailySceneSpeech.js']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8');
      assert.doesNotMatch(src, /InAppReminderBanner|yinRequiredLineSpeech/);
    }
  });
});
