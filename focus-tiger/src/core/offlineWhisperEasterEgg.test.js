/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OFFLINE_WHISPER_LINES,
  createOfflineWhisperEasterEgg,
  installOfflineWhisperEasterEgg,
  isNavigatorOffline,
  normalizeOfflineWhisperLocale,
  offlineWhisperEasterEgg,
  offlineWhisperLineForLocale,
  resetOfflineWhisperEasterEggForTests
} from './offlineWhisperEasterEgg.js';
import {
  resetSystemTtsLifecycleForTests,
  speakSystemTts,
  stopSystemTts,
  subscribeSystemTtsLifecycle
} from './systemTtsBridge.js';

const here = dirname(fileURLToPath(import.meta.url));

function harness(overrides = {}) {
  const listeners = new Set();
  const spoken = [];
  const timers = [];
  let active = null;
  let offline = overrides.offline ?? true;
  let locale = overrides.locale ?? 'en';
  const egg = createOfflineWhisperEasterEgg({
    isOffline: () => offline,
    getLocale: () => locale,
    speak: (payload) => {
      spoken.push(payload);
      if (overrides.speakReturns === false) return false;
      // Mirror the bridge: dispatch emits 'speaking' synchronously.
      active = 900 + spoken.length;
      for (const fn of [...listeners]) fn({ type: 'speaking', utteranceId: active, source: 'web' });
      return true;
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getActiveUtteranceId: () => active,
    setTimer: (fn, ms) => {
      const t = { fn, ms, cancelled: false };
      timers.push(t);
      return t;
    },
    clearTimer: (t) => {
      t.cancelled = true;
    }
  });
  egg.install();
  let seq = 0;
  return {
    egg,
    spoken,
    timers,
    listeners,
    setOffline: (v) => {
      offline = v;
    },
    setLocale: (v) => {
      locale = v;
    },
    start() {
      seq += 1;
      active = seq;
      for (const fn of [...listeners]) fn({ type: 'speaking', utteranceId: seq, source: 'electron' });
      return seq;
    },
    end(id, type = 'done') {
      if (active === id) active = null;
      for (const fn of [...listeners]) fn({ type, utteranceId: id, source: 'electron' });
    },
    setActive: (v) => {
      active = v;
    },
    flush() {
      const due = timers.splice(0);
      for (const t of due) if (!t.cancelled) t.fn();
    }
  };
}

describe('T131 offline whisper lines', () => {
  it('uses the approved EN / JA / ZH copy', () => {
    assert.equal(OFFLINE_WHISPER_LINES.en, 'No signal needed here.');
    assert.equal(OFFLINE_WHISPER_LINES.ja, '圏外でも、ここは開いています。');
    assert.equal(OFFLINE_WHISPER_LINES.zh, '无需连网，这里始终安静开着。');
    assert.equal(offlineWhisperLineForLocale('ja-JP'), OFFLINE_WHISPER_LINES.ja);
    assert.equal(offlineWhisperLineForLocale('zh-Hans'), OFFLINE_WHISPER_LINES.zh);
    assert.equal(offlineWhisperLineForLocale(undefined), OFFLINE_WHISPER_LINES.en);
    assert.equal(normalizeOfflineWhisperLocale('ZH_TW'), 'zh');
  });

  it('matches the dedicated locale slice copy', () => {
    const slice = JSON.parse(
      readFileSync(join(here, '../locales/slices/t131-offline-whisper-postcard.json'), 'utf8')
    );
    assert.equal(slice.en.T131_OFFLINE_WHISPER_LINE, OFFLINE_WHISPER_LINES.en);
    assert.equal(slice.ja.T131_OFFLINE_WHISPER_LINE, OFFLINE_WHISPER_LINES.ja);
    assert.equal(slice.zh.T131_OFFLINE_WHISPER_LINE, OFFLINE_WHISPER_LINES.zh);
  });

  it('checks navigator.onLine gracefully', () => {
    assert.equal(isNavigatorOffline({ navigator: { onLine: false } }), true);
    assert.equal(isNavigatorOffline({ navigator: { onLine: true } }), false);
    assert.equal(isNavigatorOffline({ navigator: {} }), false);
    assert.equal(isNavigatorOffline({}), false);
    assert.equal(isNavigatorOffline(null), typeof navigator !== 'undefined' && navigator.onLine === false);
  });

  it('keeps English copy free of religious words', () => {
    assert.doesNotMatch(OFFLINE_WHISPER_LINES.en, /zen|buddh|meditat|pray|sacred|spirit|monk|temple|dharma|karma/i);
  });
});

describe('T131 offline whisper behaviour', () => {
  it('whispers once after the first offline utterance finishes naturally', () => {
    const h = harness();
    const id = h.start();
    assert.equal(h.spoken.length, 0, 'never speaks while the line is playing');
    h.end(id, 'done');
    assert.equal(h.spoken.length, 0, 'waits for the gentle delay');
    assert.equal(h.timers.length, 1);
    h.flush();
    assert.equal(h.spoken.length, 1);
    assert.equal(h.spoken[0].text, OFFLINE_WHISPER_LINES.en);
    assert.equal(h.spoken[0].locale, 'en-US');
    assert.equal(h.egg.hasWhispered(), true);

    const id2 = h.start();
    h.end(id2, 'done');
    h.flush();
    assert.equal(h.spoken.length, 1, 'single-session dedupe');
  });

  it('speaks the Japanese line for JA', () => {
    const h = harness({ locale: 'ja' });
    const id = h.start();
    h.end(id);
    h.flush();
    assert.equal(h.spoken[0].text, OFFLINE_WHISPER_LINES.ja);
    assert.equal(h.spoken[0].locale, 'ja-JP');
  });

  it('consumes the egg silently for ZH (text-only locale)', () => {
    const h = harness({ locale: 'zh' });
    const id = h.start();
    h.end(id);
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.hasWhispered(), true);
  });

  it('does nothing while online', () => {
    const h = harness({ offline: false });
    const id = h.start();
    h.end(id);
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.hasWhispered(), false);
  });

  it('does not whisper if the device came back online before delivery', () => {
    const h = harness();
    const id = h.start();
    h.end(id);
    h.setOffline(false);
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.hasWhispered(), false);
  });

  it('never cuts off a line that was stopped or superseded; defers to the next natural end', () => {
    const h = harness();
    const first = h.start();
    const second = h.start(); // newest wins: first is stopped
    h.end(first, 'stopped');
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.isPending(), true);
    h.end(second, 'done');
    h.flush();
    assert.equal(h.spoken.length, 1);
  });

  it('does not whisper right after a user stop with nothing playing', () => {
    const h = harness();
    const id = h.start();
    h.end(id, 'stopped');
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.hasWhispered(), false);
  });

  it('cancels a scheduled whisper when a new line starts before it fires', () => {
    const h = harness();
    const id = h.start();
    h.end(id);
    const next = h.start();
    h.flush();
    assert.equal(h.spoken.length, 0, 'new line is playing');
    h.end(next);
    h.flush();
    assert.equal(h.spoken.length, 1);
  });

  it('skips delivery if another utterance is active at fire time', () => {
    const h = harness();
    const id = h.start();
    h.end(id);
    h.setActive(42);
    h.flush();
    assert.equal(h.spoken.length, 0);
    assert.equal(h.egg.isPending(), true);
  });

  it('does not treat its own whisper utterance as a new trigger', () => {
    const h = harness();
    const id = h.start();
    h.end(id);
    h.flush();
    assert.equal(h.spoken.length, 1);
    h.egg.reset();
    // After a reset, the whisper's own lifecycle must still be ignored.
    const again = harness();
    const a = again.start();
    again.end(a);
    again.flush();
    again.end(901, 'done');
    again.flush();
    assert.equal(again.spoken.length, 1);
  });

  it('reset helper clears session dedupe for tests', () => {
    const h = harness();
    const id = h.start();
    h.end(id);
    h.flush();
    h.egg.reset();
    assert.equal(h.egg.hasWhispered(), false);
    const id2 = h.start();
    h.end(id2);
    h.flush();
    assert.equal(h.spoken.length, 2);
  });

  it('uninstall stops observing', () => {
    const h = harness();
    h.egg.uninstall();
    assert.equal(h.listeners.size, 0);
    assert.equal(h.egg.isInstalled(), false);
  });

  it('does not persist anything to storage', () => {
    const src = readFileSync(join(here, 'offlineWhisperEasterEgg.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /localStorage|sessionStorage|setItem/);
    assert.doesNotMatch(code, /desktop\/systemTts|stopSystemTts/);
  });
});

describe('T131 offline whisper wired through the real speech bridge lifecycle', () => {
  function webGlobal() {
    const spokenTexts = [];
    class Utterance {
      constructor(text) {
        this.text = text;
      }
    }
    return {
      spokenTexts,
      navigator: { onLine: false },
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: {
        cancel() {},
        speak(u) {
          spokenTexts.push(u.text);
          queueMicrotask(() => u.onend?.());
        }
      }
    };
  }

  it('yinSceneLineSpeech installs the observer and the whisper follows a finished line', async () => {
    resetSystemTtsLifecycleForTests();
    await import('./yinSceneLineSpeech.js');
    installOfflineWhisperEasterEgg();
    resetOfflineWhisperEasterEggForTests();
    assert.equal(offlineWhisperEasterEgg.isInstalled(), true);

    const g = webGlobal();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const originalSynth = Object.getOwnPropertyDescriptor(globalThis, 'speechSynthesis');
    const originalUtter = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    // The whisper speaks through the renderer's own global, like production.
    Object.defineProperty(globalThis, 'speechSynthesis', { value: g.speechSynthesis, configurable: true });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      value: g.SpeechSynthesisUtterance,
      configurable: true
    });
    try {
    assert.equal(speakSystemTts({ text: 'A quiet line.', locale: 'en-US', globalObj: g }), true);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(g.spokenTexts, ['A quiet line.']);
    await new Promise((r) => setTimeout(r, 800));
    assert.deepEqual(g.spokenTexts, ['A quiet line.', OFFLINE_WHISPER_LINES.en]);

    speakSystemTts({ text: 'Another line.', locale: 'en-US', globalObj: g });
    await new Promise((r) => setTimeout(r, 800));
    assert.equal(g.spokenTexts.filter((x) => x === OFFLINE_WHISPER_LINES.en).length, 1);
    } finally {
      if (original) Object.defineProperty(globalThis, 'navigator', original);
      if (originalSynth) Object.defineProperty(globalThis, 'speechSynthesis', originalSynth);
      else delete globalThis.speechSynthesis;
      if (originalUtter) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', originalUtter);
      else delete globalThis.SpeechSynthesisUtterance;
    }
    resetSystemTtsLifecycleForTests();
  });

  it('a stopped line does not produce a whisper', async () => {
    resetSystemTtsLifecycleForTests();
    installOfflineWhisperEasterEgg();
    resetOfflineWhisperEasterEggForTests();
    const events = [];
    const off = subscribeSystemTtsLifecycle((e) => events.push(e.type));
    const g = webGlobal();
    g.speechSynthesis.speak = (u) => {
      g.spokenTexts.push(u.text);
    };
    speakSystemTts({ text: 'Interrupted line.', locale: 'en-US', globalObj: g });
    stopSystemTts(g);
    await new Promise((r) => setTimeout(r, 800));
    assert.ok(events.includes('stopped'));
    assert.deepEqual(g.spokenTexts, ['Interrupted line.']);
    off();
    resetSystemTtsLifecycleForTests();
  });
});
