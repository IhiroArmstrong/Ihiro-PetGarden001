/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  YIN_SPEAKS_WITH_YOU_STORAGE_KEY,
  defaultYinSpeaksWithYouPref,
  isYinSpeaksWithYouEnabled,
  normalizeYinSpeaksWithYouPref,
  readYinSpeaksWithYouPref,
  setYinSpeaksWithYouEnabled,
  subscribeYinSpeaksWithYouChange
} from './yinSpeaksWithYouPreference.js';
import {
  SYSTEM_TTS_PREF_STORAGE_KEY,
  isSystemTtsAnnouncementsEnabled
} from './systemTtsPreference.js';
import {
  DEFAULT_YIN_SCENE_PAUSE_MS,
  createYinSceneLineSpeech,
  createYinSessionTransitionSpeech,
  isLocaleSupportedForYinSceneSpeech,
  isYinSceneSpeechAvailable
} from './yinSceneLineSpeech.js';
import { shouldSpeakConfideReply } from './systemTtsBridge.js';
import { AUDIO_CONSUMERS } from './audioConsumerRegistry.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from './localStateKeys.js';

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

function createDesktopGlobal(extraBridge = {}) {
  return {
    desktopShell: {
      isDesktop: true,
      systemTts: {
        speak: async () => ({ ok: true }),
        stop: async () => ({ ok: true }),
        ...extraBridge
      }
    }
  };
}

describe('T127-K1: Yin speaks with you preference (PO 2=A)', () => {
  it('defaults to ON, persists across reads, and leaves legacy Voice announcements untouched', () => {
    const storage = createMemStorage();
    assert.deepEqual(defaultYinSpeaksWithYouPref(), { enabled: true });
    assert.equal(isYinSpeaksWithYouEnabled(storage), true);
    assert.equal(isSystemTtsAnnouncementsEnabled(storage), false);

    const off = setYinSpeaksWithYouEnabled(storage, false);
    assert.deepEqual(off, { enabled: false, saved: true });
    assert.equal(isYinSpeaksWithYouEnabled(storage), false);
    assert.equal(storage.getItem(SYSTEM_TTS_PREF_STORAGE_KEY), null);
    assert.equal(isSystemTtsAnnouncementsEnabled(storage), false);

    const on = setYinSpeaksWithYouEnabled(storage, true);
    assert.deepEqual(on, { enabled: true, saved: true });
    assert.equal(readYinSpeaksWithYouPref(storage).enabled, true);
  });

  it('normalizes malformed or missing values safely to default ON', () => {
    assert.deepEqual(normalizeYinSpeaksWithYouPref(null), { enabled: true });
    assert.deepEqual(normalizeYinSpeaksWithYouPref({}), { enabled: true });
    assert.deepEqual(normalizeYinSpeaksWithYouPref({ enabled: false }), { enabled: false });
    const badStorage = createMemStorage({ [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]: '{broken' });
    assert.equal(isYinSpeaksWithYouEnabled(badStorage), true);
  });

  it('is registered in localStateKeys and audioConsumerRegistry', () => {
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(YIN_SPEAKS_WITH_YOU_STORAGE_KEY));
    const row = AUDIO_CONSUMERS.find((item) => item.id === 'yin-scene-line-tts');
    assert.equal(row?.file, 'src/core/yinSceneLineSpeech.js');
    assert.equal(row?.gate, 'yin-speaks-with-you');
  });
});

describe('T127-K1: yinSceneLineSpeech guardrails & sequencing', () => {
  it('speaks EN and JA on desktop, stays silent in ZH and on web (no bridge)', () => {
    assert.equal(isLocaleSupportedForYinSceneSpeech('en'), true);
    assert.equal(isLocaleSupportedForYinSceneSpeech('ja'), true);
    assert.equal(isLocaleSupportedForYinSceneSpeech('zh'), false);
    assert.equal(isLocaleSupportedForYinSceneSpeech('zh-CN'), false);

    assert.equal(isYinSceneSpeechAvailable({}), false);
    assert.equal(isYinSceneSpeechAvailable(createDesktopGlobal()), true);

    const spoken = [];
    const storage = createMemStorage();
    const zhCtrl = createYinSceneLineSpeech({
      globalObj: createDesktopGlobal(),
      storage,
      getLocale: () => 'zh',
      speak: (p) => {
        spoken.push(p);
        return true;
      }
    });
    assert.equal(zhCtrl.start('中文不硬读'), false);
    assert.equal(spoken.length, 0);
    zhCtrl.destroy();

    const webCtrl = createYinSceneLineSpeech({
      globalObj: {},
      storage,
      getLocale: () => 'en',
      speak: (p) => {
        spoken.push(p);
        return true;
      }
    });
    assert.equal(webCtrl.start('Welcome back.'), false);
    assert.equal(spoken.length, 0);
    webCtrl.destroy();

    const jaCtrl = createYinSceneLineSpeech({
      globalObj: createDesktopGlobal(),
      storage,
      getLocale: () => 'ja',
      speak: (p) => {
        spoken.push(p);
        return true;
      }
    });
    assert.equal(jaCtrl.start('おかえりなさい。'), true);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].locale, 'ja-JP');
    jaCtrl.destroy();
  });

  it('plays intro -> pause -> question in order and cancels cleanly on stop()', () => {
    const storage = createMemStorage();
    const calls = [];
    const timers = [];
    let stopCalls = 0;

    const ctrl = createYinSceneLineSpeech({
      globalObj: createDesktopGlobal(),
      storage,
      getLocale: () => 'en',
      speak: (payload) => {
        calls.push(payload);
        return true;
      },
      stop: () => {
        stopCalls += 1;
      },
      setTimer: (fn, ms) => {
        const entry = { fn, ms, cleared: false };
        timers.push(entry);
        return entry;
      },
      clearTimer: (entry) => {
        if (entry) entry.cleared = true;
      }
    });

    const ok = ctrl.startSequence(['Intro line', 'Question line'], {
      pauseMs: DEFAULT_YIN_SCENE_PAUSE_MS
    });
    assert.equal(ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].text, 'Intro line');

    calls[0].onFinished();
    assert.equal(timers.length, 1);
    assert.equal(timers[0].ms, DEFAULT_YIN_SCENE_PAUSE_MS);
    assert.equal(calls.length, 1);

    timers[0].fn();
    assert.equal(calls.length, 2);
    assert.equal(calls[1].text, 'Question line');

    ctrl.stop();
    assert.equal(stopCalls, 1);
    assert.equal(ctrl.isActive(), false);

    ctrl.startSequence(['Intro 2', 'Question 2'], { pauseMs: 700 });
    assert.equal(calls.length, 3);
    calls[2].onFinished();
    assert.equal(timers.length, 2);
    ctrl.stop();
    assert.equal(timers[1].cleared, true);
    timers[1].fn();
    assert.equal(calls.length, 3);
    ctrl.destroy();
  });

  it('stops active scene speech immediately when Yin speaks with you is turned OFF', () => {
    const storage = createMemStorage();
    let stopCalls = 0;
    const spoken = [];
    const ctrl = createYinSceneLineSpeech({
      globalObj: createDesktopGlobal(),
      storage,
      getLocale: () => 'en',
      speak: (p) => {
        spoken.push(p.text);
        return true;
      },
      stop: () => {
        stopCalls += 1;
      }
    });

    const seen = [];
    const unsub = subscribeYinSpeaksWithYouChange((v) => seen.push(v));
    assert.equal(ctrl.start('Let your shoulders drop.'), true);
    assert.equal(spoken.length, 1);

    setYinSpeaksWithYouEnabled(storage, false);
    assert.equal(stopCalls, 1);
    assert.deepEqual(seen, [false]);
    assert.equal(ctrl.start('Should stay silent'), false);
    assert.equal(spoken.length, 1);

    setYinSpeaksWithYouEnabled(storage, true);
    assert.equal(ctrl.start('Welcome back.'), true);
    assert.equal(spoken.length, 2);

    unsub();
    ctrl.destroy();
  });

  it('Scene 3 session transition helper speaks settle & rise only when enabled', () => {
    const storage = createMemStorage();
    const spoken = [];
    const speech = createYinSceneLineSpeech({
      globalObj: createDesktopGlobal(),
      storage,
      getLocale: () => 'en',
      speak: (p) => {
        spoken.push(p.text);
        return true;
      }
    });
    const dict = {
      YIN_SCENE_SIT_SETTLE: "Let your shoulders drop. I'll sit right here with you.",
      YIN_SCENE_SIT_RISE: 'Welcome back. Take your time.'
    };
    const transitions = createYinSessionTransitionSpeech({
      getText: (k) => dict[k] || k,
      speech
    });

    assert.equal(transitions.speakSitSettle(), true);
    assert.equal(transitions.speakSitRise(), true);
    assert.deepEqual(spoken, [dict.YIN_SCENE_SIT_SETTLE, dict.YIN_SCENE_SIT_RISE]);

    setYinSpeaksWithYouEnabled(storage, false);
    assert.equal(transitions.speakSitSettle(), false);
    assert.equal(transitions.speakSitRise(), false);
    assert.equal(spoken.length, 2);
    transitions.destroy();
  });

  it('preserves crisis reply speech (PO 1=A) and trilingual slice secularized copy', () => {
    assert.equal(shouldSpeakConfideReply('crisis', 'Please reach out to someone you trust.'), true);

    const slice = JSON.parse(
      readFileSync(
        new URL('../locales/slices/t127-yin-lipsync-voice-scenes.json', import.meta.url),
        'utf8'
      )
    );
    const enKeys = Object.keys(slice.en).sort();
    assert.deepEqual(Object.keys(slice.zh).sort(), enKeys);
    assert.deepEqual(Object.keys(slice.ja).sort(), enKeys);
    assert.match(slice.en.YIN_SCENE_CI_INTRO, /Zen koans/i);
    assert.match(slice.en.YIN_SCENE_CI_INTRO, /aren't religious/i);
    assert.match(slice.en.YIN_SCENE_CI_INTRO, /quieter heart/i);
  });
});
