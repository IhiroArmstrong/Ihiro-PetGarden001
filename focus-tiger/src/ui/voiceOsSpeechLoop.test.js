/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import vm from 'node:vm';
import { installDom, flush } from './edgeGuardDomHarness.helper.mjs';
import { setLocale } from '../locales/i18n.js';
import {
  YIN_SPEAKS_WITH_YOU_STORAGE_KEY,
  setOfficeGlobalMuteEnabled
} from '../core/yinSpeaksWithYouPreference.js';
import { markColdStartGoalSeen } from '../core/coldStartGoalGate.js';
import { markFiveMomentsCompassSeen } from '../core/fiveMomentsCompassGate.js';
import { COLD_START_STEPPED_HINTS_KEY } from '../core/coldStartSteppedHintsState.js';
import {
  resetSystemTtsLifecycleForTests,
  speakSystemTts,
  getActiveSystemTtsUtteranceId
} from '../core/systemTtsBridge.js';
import {
  VOICE_OS_EVENT_NAME,
  initVoiceOsSpeechLoop,
  resolveVoiceOsSpeechText
} from './voiceOsSpeechLoop.js';
import {
  VOICE_OS_GUIDE_ID,
  VOICE_OS_GUIDE_SESSION_KEY,
  VOICE_OS_GUIDE_OPT_OUT_ID,
  initVoiceOsFirstVisitGuide
} from './voiceOsFirstVisitGuide.js';
import { Z } from './zIndexLayers.js';
import { PRIMARY_BTN_BG, PRIMARY_BTN_TEXT, SECONDARY_BTN_BORDER } from './buttonStyles.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const copy = JSON.parse(read('../locales/slices/t162-k3-voice-os-speech.json'));

let env;
let cleanups = [];

function storage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: (k) => { map.delete(String(k)); }
  };
}

function setupEnv() {
  const dom = installDom();
  dom.win.localStorage = dom.storage;
  dom.win.sessionStorage = storage();
  markColdStartGoalSeen(dom.storage);
  markFiveMomentsCompassSeen(dom.storage);
  dom.calls = [];
  dom.stops = 0;
  dom.lip = {
    speaking: false,
    starts: 0,
    stops: 0,
    handleLifecycle(event) {
      if (event.type === 'speaking') {
        this.speaking = true;
        this.starts += 1;
      } else {
        this.speaking = false;
        this.stops += 1;
      }
    },
    getState() { return { speaking: this.speaking }; },
    stop() { this.speaking = false; this.stops += 1; }
  };
  dom.timers = new Map();
  let seq = 0;
  dom.setTimeoutFn = (fn, ms) => {
    seq += 1;
    dom.timers.set(seq, { fn, ms });
    return seq;
  };
  dom.clearTimeoutFn = (id) => { dom.timers.delete(id); };
  dom.tick = () => {
    const entries = [...dom.timers.entries()];
    for (const [id, timer] of entries) {
      if (!dom.timers.has(id)) continue;
      dom.timers.delete(id);
      timer.fn();
    }
  };
  return dom;
}

beforeEach(() => {
  resetSystemTtsLifecycleForTests();
  env = setupEnv();
  setLocale('en', { persist: false });
});

afterEach(() => {
  for (const item of cleanups.reverse()) {
    try { item.destroy(); } catch { /* ignore */ }
  }
  cleanups = [];
  resetSystemTtsLifecycleForTests();
  setLocale('en', { persist: false });
});

function track(item) {
  cleanups.push(item);
  return item;
}

function loop(extra = {}, e = env) {
  return track(initVoiceOsSpeechLoop({
    window: e.win,
    speakSystemTts: (payload) => { e.calls.push(payload); return true; },
    stopSystemTts: () => { e.stops += 1; },
    lipSync: e.lip,
    ...extra
  }));
}

function guide(extra = {}, e = env) {
  return track(initVoiceOsFirstVisitGuide({
    window: e.win,
    document: e.doc,
    setTimeoutFn: e.setTimeoutFn,
    clearTimeoutFn: e.clearTimeoutFn,
    ...extra
  }));
}

function emit(detail, e = env) {
  const event = new CustomEvent(VOICE_OS_EVENT_NAME, { detail });
  e.win.dispatchEvent(event);
}

const safe = (action, extra = {}) => ({ type: 'understood', safety: 'safe', action, ...extra });

test('resolves every speech category in English, Japanese and Chinese', () => {
  const cases = [
    [safe('breathing', { minutes: 10 }), 'T162_K3_BREATHING'],
    [safe('open_journal'), 'T162_K3_JOURNAL'],
    [safe('open_home'), 'T162_K3_GENERAL'],
    [{ type: 'confirm-guided', action: 'open_backup' }, 'T162_K3_CONFIRM_BACKUP'],
    [{ type: 'confirm-guided', action: 'restore' }, 'T162_K3_CONFIRM_OTHER'],
    [{ type: 'maintenance-completed', action: 'backup' }, 'T162_K3_DONE_BACKUP'],
    [{ type: 'maintenance-completed', action: 'restore' }, 'T162_K3_DONE_RESTORE'],
    [{ type: 'maintenance-completed', action: 'export' }, 'T162_K3_DONE_OTHER']
  ];
  const numbers = { en: 'ten', ja: '10', zh: '10' };
  for (const loc of ['en', 'ja', 'zh']) {
    for (const [detail, key] of cases) {
      assert.equal(
        resolveVoiceOsSpeechText(detail, loc),
        copy[loc][key].replace('{minutes}', numbers[loc]),
        loc + ' ' + key
      );
    }
    assert.equal(resolveVoiceOsSpeechText(safe('breathing'), loc), copy[loc].T162_K3_BREATHING_UNTIMED);
  }
  assert.equal(
    resolveVoiceOsSpeechText(safe('breathing', { minutes: 10 }), 'en'),
    'Right away — starting a ten-minute breathing session for you.'
  );
  assert.match(resolveVoiceOsSpeechText(safe('breathing', { minutes: 25 }), 'en'), /25-minute/);
  assert.match(resolveVoiceOsSpeechText(safe('breathing', { minutes: 1 }), 'en'), /one-minute/);
});

test('accepts supported event and action aliases and handles sensitive requests gently', () => {
  for (const field of ['type', 'kind', 'status', 'phase']) {
    assert.equal(
      resolveVoiceOsSpeechText({ [field]: 'understood', safety: 'safe', intent: 'journal' }, 'en'),
      copy.en.T162_K3_JOURNAL
    );
  }
  for (const action of ['breathing', 'grounding', 'start_breathing', 'startBreathing']) {
    assert.equal(resolveVoiceOsSpeechText({ kind: 'understood', safety: 'safe', category: action }, 'en'),
      copy.en.T162_K3_BREATHING_UNTIMED);
  }
  assert.equal(resolveVoiceOsSpeechText(safe('reflection'), 'en'), copy.en.T162_K3_JOURNAL);
  for (const action of ['restore', 'restore_backup', 'export', 'clear', 'privacy', 'reset', 'delete']) {
    assert.equal(
      resolveVoiceOsSpeechText({ status: 'confirm-guided', action }, 'en'),
      copy.en.T162_K3_CONFIRM_OTHER
    );
  }
  assert.equal(
    resolveVoiceOsSpeechText({ type: 'maintenance-completed', action: 'restore_backup' }, 'en'),
    copy.en.T162_K3_DONE_RESTORE
  );
  assert.equal(resolveVoiceOsSpeechText(safe('delete_all'), 'en'), copy.en.T162_K3_CONFIRM_OTHER);
});

test('understands commandId and params from the voice command registry contract', () => {
  assert.equal(
    resolveVoiceOsSpeechText({ type: 'understood', safety: 'safe', commandId: 'breathing.start', params: { minutes: 10 } }, 'en'),
    'Right away — starting a ten-minute breathing session for you.'
  );
  assert.equal(resolveVoiceOsSpeechText({ type: 'understood', safety: 'safe', commandId: 'growth-journal.open' }, 'en'), copy.en.T162_K3_JOURNAL);
  assert.equal(resolveVoiceOsSpeechText({ type: 'understood', safety: 'confirm-guided', commandId: 'backup.local' }, 'en'), '');
  assert.equal(resolveVoiceOsSpeechText({ type: 'confirm-guided', commandId: 'backup.local' }, 'en'), copy.en.T162_K3_CONFIRM_BACKUP);
  assert.equal(resolveVoiceOsSpeechText({ type: 'maintenance-completed', commandId: 'backup.restore' }, 'en'), copy.en.T162_K3_DONE_RESTORE);
  assert.equal(resolveVoiceOsSpeechText({ type: 'understood', safety: 'safe', commandId: 'sit.start', ok: false }, 'en'), '');
});

test('ignores unknown, unsafe and malformed events without interrupting speech', () => {
  const l = loop();
  emit(safe('open_home'));
  const throwing = {};
  Object.defineProperty(throwing, 'type', { get() { throw new Error('bad detail'); } });
  for (const detail of [
    null, undefined, '', 4, [], {}, { type: 'unknown' },
    { type: 'understood', action: 'journal' },
    { type: 'understood', safety: 'unsafe', action: 'journal' },
    { type: 'maintenance-completed', action: 'backup', ok: false },
    throwing
  ]) {
    assert.equal(resolveVoiceOsSpeechText(detail, 'en'), '');
    assert.doesNotThrow(() => l.handleEvent({ detail }));
  }
  assert.doesNotThrow(() => l.handleEvent(null));
  assert.equal(env.calls.length, 1);
  assert.equal(env.stops, 0);
});

test('speech loop is idempotent and removes listeners on destroy', () => {
  const l = loop();
  assert.equal(initVoiceOsSpeechLoop({ window: env.win }), l);
  assert.equal(env.win.listenerCount(VOICE_OS_EVENT_NAME), 1);
  emit(safe('journal'));
  assert.equal(env.calls.length, 1);
  assert.equal(l.isSpeaking(), true);
  assert.equal(env.lip.speaking, true);
  env.calls[0].onEnd();
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.lip.speaking, false);

  emit(safe('open_home'));
  env.calls[1].onError();
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.lip.speaking, false);

  emit(safe('open_home'));
  l.destroy();
  l.destroy();
  assert.equal(env.stops, 1);
  assert.equal(env.lip.speaking, false);
  assert.equal(env.win.listenerCount(VOICE_OS_EVENT_NAME), 0);
  emit(safe('journal'));
  assert.equal(env.calls.length, 3);
  const next = loop();
  assert.notEqual(next, l);
});

test('a new utterance interrupts the previous one and stale callbacks cannot stop newer lip sync', () => {
  const l = loop();
  emit(safe('breathing', { minutes: 10 }));
  const first = env.calls[0];
  emit(safe('journal'));
  const second = env.calls[1];
  assert.equal(env.stops, 1);
  assert.equal(second.text, copy.en.T162_K3_JOURNAL);
  assert.equal(env.lip.speaking, true);
  const stops = env.lip.stops;
  first.onEnd();
  first.onError();
  first.onCancel();
  first.onFinished();
  assert.equal(l.isSpeaking(), true);
  assert.equal(env.lip.speaking, true);
  assert.equal(env.lip.stops, stops);
  second.onEnd();
  assert.equal(env.lip.speaking, false);

  first.onStart();
  assert.equal(env.lip.speaking, false);
});

test('canonical T139 mute and injected mute block speech loop and first-visit audio', () => {
  for (const mode of ['office', 'pending', 'silent', 'injected']) {
    for (const item of cleanups.reverse()) item.destroy();
    cleanups = [];
    env = setupEnv();
    const extra = {};
    if (mode === 'office') setOfficeGlobalMuteEnabled(true, env.storage);
    if (mode === 'pending' || mode === 'silent') {
      env.storage.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, JSON.stringify({
        enabled: true, coldStartVoiceChoice: mode
      }));
    }
    if (mode === 'injected') extra.isMuted = () => true;

    if (mode === 'injected') {
      const l = loop(extra);
      emit(safe('journal'));
      assert.equal(l.isSpeaking(), false);
    } else {
      loop();
      emit(safe('journal'));
    }
    const g = guide(mode === 'injected'
      ? { ...extra, speakSystemTts: (p) => { env.calls.push(p); return true; }, lipSync: env.lip }
      : {});
    env.tick();
    assert.equal(g.hasShownThisSession(), true, mode);
    assert.ok(env.doc.getElementById(VOICE_OS_GUIDE_ID), mode);
    assert.equal(env.calls.length, 0, mode);
    assert.equal(env.lip.starts, 0, mode);
  }
});

test('turning on T139 mute stops an active utterance and its lip sync', () => {
  const l = loop();
  emit(safe('journal'));
  // The real setter stops global TTS; mark the custom window muted as well.
  env.storage.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, JSON.stringify({
    enabled: true, officeGlobalMute: true
  }));
  setOfficeGlobalMuteEnabled(true);
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.lip.speaking, false);
});

test('real System TTS bridge drives the loop and a later external line keeps its ownership', async () => {
  const played = [];
  let stops = 0;
  env.win.desktopShell = {
    isDesktop: true,
    systemTts: {
      speak(payload) {
        return new Promise((resolve, reject) => played.push({ ...payload, resolve, reject }));
      },
      stop() { stops += 1; return Promise.resolve(); }
    }
  };
  const l = track(initVoiceOsSpeechLoop({ window: env.win, lipSync: env.lip }));
  emit(safe('journal'));
  await flush();
  assert.equal(played.length, 1);
  assert.equal(env.lip.speaking, true);

  emit({ type: 'maintenance-completed', action: 'backup' });
  await flush();
  assert.equal(played.length, 2);
  played[0].resolve({ ok: true });
  await flush();
  assert.equal(l.isSpeaking(), true);
  assert.equal(env.lip.speaking, true);

  played[1].reject(new Error('speech failed'));
  await flush();
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.lip.speaking, false);

  emit(safe('open_home'));
  await flush();
  speakSystemTts({ text: 'Another line', locale: 'en-US', globalObj: env.win });
  await flush();
  assert.equal(l.isSpeaking(), false);
  const before = stops;
  l.destroy();
  await flush();
  assert.equal(stops, before);
  assert.notEqual(getActiveSystemTtsUtteranceId(), null);
  played.at(-1).resolve({ ok: true });
  await flush();
});

test('first-visit guide shows and speaks once per session and follows locale changes', () => {
  loop();
  const g = guide();
  assert.equal(initVoiceOsFirstVisitGuide({ window: env.win }), g);
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  env.tick();
  const card = env.doc.getElementById(VOICE_OS_GUIDE_ID);
  assert.ok(card);
  assert.equal(card.querySelector('p').textContent, copy.en.T162_K3_GUIDE_MESSAGE);
  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].text, copy.en.T162_K3_GUIDE_MESSAGE);
  assert.equal(env.win.sessionStorage.getItem(VOICE_OS_GUIDE_SESSION_KEY), '1');

  setLocale('ja', { persist: false });
  assert.equal(card.querySelector('p').textContent, copy.ja.T162_K3_GUIDE_MESSAGE);
  setLocale('en', { persist: false });
  assert.equal(card.querySelector('p').textContent, copy.en.T162_K3_GUIDE_MESSAGE);

  // A new command interrupts the guide; dismissing the card must not stop that command.
  emit(safe('journal'));
  assert.equal(env.calls.length, 2);
  card.querySelector('[data-testid="voice-os-first-visit-guide-dismiss"]').click();
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  assert.equal(env.lip.speaking, true);
  assert.equal(g.trigger(), false);

  g.destroy();
  const again = guide();
  assert.equal(env.timers.size, 0);
  assert.equal(again.trigger(), false);

  // A reload keeps sessionStorage even though the page memory is new.
  const reloaded = setupEnv();
  reloaded.win.sessionStorage = env.win.sessionStorage;
  const afterReload = guide({}, reloaded);
  assert.equal(afterReload.hasShownThisSession(), true);
  assert.equal(reloaded.timers.size, 0);
});

test('first-visit guide defers while cold start, greeting or speech is active', () => {
  const blockers = [
    ['cold-start card', () => {
      const el = env.doc.createElement('div');
      el.id = 'why-samatia-deck-card';
      el.className = 'is-visible';
      env.doc.body.appendChild(el);
      return () => el.remove();
    }],
    ['cold-start pending class', () => {
      env.doc.body.className = 'ft-opening-stage-pending';
      return () => { env.doc.body.className = ''; };
    }],
    ['home greeting', () => {
      const el = env.doc.createElement('div');
      el.id = 'in-app-reminder-banner';
      el.className = 'is-visible';
      env.doc.body.appendChild(el);
      return () => { el.hidden = true; };
    }],
    ['speech synthesis', () => {
      env.win.speechSynthesis = { speaking: true };
      return () => { env.win.speechSynthesis.speaking = false; };
    }],
    ['lip sync', () => {
      env.lip.speaking = true;
      return () => { env.lip.speaking = false; };
    }],
    ['system TTS', () => {
      env.win.desktopShell = {
        isDesktop: true,
        systemTts: {
          speak() { return new Promise((resolve) => { env.finish = resolve; }); },
          stop() { return Promise.resolve(); }
        }
      };
      speakSystemTts({ text: 'Welcome', locale: 'en-US', globalObj: env.win });
      return async () => { await flush(); env.finish({ ok: true }); await flush(); };
    }]
  ];

  return (async () => {
    for (const [name, block] of blockers) {
      for (const item of cleanups.reverse()) item.destroy();
      cleanups = [];
      env = setupEnv();
      resetSystemTtsLifecycleForTests();
      const release = block();
      const g = guide({
        speakSystemTts: (p) => { env.calls.push(p); return true; },
        stopSystemTts() {},
        lipSync: env.lip
      });
      env.tick();
      env.tick();
      assert.equal(g.hasShownThisSession(), false, name);
      assert.equal(env.calls.length, 0, name);
      assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null, name);
      await release();
      env.tick();
      env.tick();
      assert.equal(g.hasShownThisSession(), true, name);
      assert.equal(env.calls.length, 1, name);
    }
  })();
});

test('first-visit guide waits for unseen cold-start cards and gives up after bounded retries', () => {
  env.storage.clear();
  const g = guide({ maxRetries: 3, coldStartWaitMs: 60000 });
  for (let i = 0; i < 10; i += 1) env.tick();
  assert.equal(g.hasShownThisSession(), false);
  assert.equal(env.timers.size, 0);
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);
});

test('Escape and click dismiss only the current hint; do not show again persists', () => {
  const l = loop();
  let g = guide();
  env.tick();
  env.doc.dispatchEvent({ type: 'keydown', key: 'Enter' });
  assert.ok(env.doc.getElementById(VOICE_OS_GUIDE_ID));
  env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.doc.listenerCount('keydown'), 0);

  // Next session: the temporary dismissal allows the hint again.
  const second = setupEnv();
  second.win.localStorage = env.storage;
  second.storage = env.storage;
  globalThis.localStorage = env.storage;
  const l2 = loop({}, second);
  g = guide({}, second);
  second.tick();
  let card = second.doc.getElementById(VOICE_OS_GUIDE_ID);
  assert.ok(card);
  card.click();
  assert.equal(second.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  assert.equal(l2.isSpeaking(), false);

  const third = setupEnv();
  third.win.localStorage = env.storage;
  globalThis.localStorage = env.storage;
  env.storage.setItem(COLD_START_STEPPED_HINTS_KEY, JSON.stringify({
    muted: ['existing-hint'], seen: ['seen-hint'], progress: {}, justLookingSeen: false
  }));
  loop({}, third);
  g = guide({}, third);
  third.tick();
  card = third.doc.getElementById(VOICE_OS_GUIDE_ID);
  assert.ok(card);
  card.querySelector('[data-testid="voice-os-first-visit-guide-never"]').click();
  assert.equal(third.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  const saved = JSON.parse(env.storage.getItem(COLD_START_STEPPED_HINTS_KEY));
  assert.deepEqual(saved.muted, ['existing-hint', VOICE_OS_GUIDE_OPT_OUT_ID]);
  assert.deepEqual(saved.seen, ['seen-hint']);

  const fourth = setupEnv();
  fourth.win.localStorage = env.storage;
  g = guide({}, fourth);
  assert.equal(fourth.timers.size, 0);
  assert.equal(g.trigger(), false);
  assert.equal(fourth.doc.getElementById(VOICE_OS_GUIDE_ID), null);
});

test('destroy clears pending timers, visible card, listeners and guide speech', () => {
  const l = loop();
  let g = guide();
  const stale = [...env.timers.values()][0].fn;
  g.destroy();
  assert.equal(env.timers.size, 0);
  stale();
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);

  g = guide();
  env.tick();
  assert.ok(env.doc.getElementById(VOICE_OS_GUIDE_ID));
  assert.equal(l.isSpeaking(), true);
  g.destroy();
  assert.equal(env.doc.getElementById(VOICE_OS_GUIDE_ID), null);
  assert.equal(env.doc.getElementById('voice-os-first-visit-guide-styles'), null);
  assert.equal(env.doc.listenerCount('keydown'), 0);
  assert.equal(env.timers.size, 0);
  assert.equal(l.isSpeaking(), false);
  assert.equal(env.lip.speaking, false);
});

test('guide degrades quietly when storage or speech fails', () => {
  const blocked = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); }
  };
  const g = guide({
    sessionStorage: blocked,
    localStorage: blocked,
    skipPendingColdStart: true,
    speakSystemTts() { throw new Error('no voice'); },
    lipSync: env.lip
  });
  assert.doesNotThrow(() => env.tick());
  assert.ok(env.doc.getElementById(VOICE_OS_GUIDE_ID));
  assert.doesNotThrow(() => g.dismissForever());
  assert.equal(g.trigger(), false);
});

test('cold-start bootstrap mounts both features and isolates failures', () => {
  const source = read('./coldStartSixtySecondStarterBootstrap.js')
    .replace(/^import\s+[\s\S]*?;\s*$/gm, '');

  function run(failing = '', loading = false) {
    const calls = [];
    let onReady = null;
    const step = (name) => () => {
      calls.push(name);
      if (name === failing) throw new Error(name);
    };
    vm.runInNewContext(source, {
      window: {},
      document: {
        readyState: loading ? 'loading' : 'complete',
        addEventListener(type, fn) { if (type === 'DOMContentLoaded') onReady = fn; }
      },
      createSixtySecondStarterController: () => ({ boot: step('starter') }),
      installYinDailySceneVoiceWiring: step('daily'),
      initVoiceOsSpeechLoop: step('loop'),
      initVoiceOsFirstVisitGuide: step('guide')
    });
    if (loading) {
      assert.deepEqual(calls, []);
      onReady();
    }
    return calls;
  }

  const expected = ['starter', 'daily', 'loop', 'guide'];
  assert.deepEqual(run(), expected);
  assert.deepEqual(run('', true), expected);
  for (const failing of expected) assert.deepEqual(run(failing), expected);
  const actual = read('./coldStartSixtySecondStarterBootstrap.js');
  assert.match(actual, /try \{\s*initVoiceOsSpeechLoop\(\);\s*\} catch/);
  assert.match(actual, /try \{\s*initVoiceOsFirstVisitGuide\(\);\s*\} catch/);
});

test('copy and style guards: three languages, warm shared tokens and safe rendering', () => {
  const keys = Object.keys(copy.en).sort();
  for (const loc of ['ja', 'zh']) {
    assert.deepEqual(Object.keys(copy[loc]).sort(), keys);
    for (const key of keys) assert.ok(copy[loc][key].trim());
  }
  const english = Object.values(copy.en).join('\n');
  assert.doesNotMatch(english, /\b(god|gods|prayer|pray|bless|blessed|blessing|amen|church|holy|divine|soul|buddha|zen master)\b/i);
  assert.doesNotMatch(JSON.stringify(copy), /overflow-wrap\s*:\s*anywhere/i);

  loop();
  guide();
  env.tick();
  const card = env.doc.getElementById(VOICE_OS_GUIDE_ID);
  assert.ok(card.classList.contains('samatia-washi-card'));
  const css = env.doc.getElementById('voice-os-first-visit-guide-styles').textContent;
  assert.ok(css.includes('z-index: ' + Z.HINT_BUBBLE));
  assert.ok(css.includes('--washi-surface-strong'));
  assert.ok(css.includes('--washi-fiber-image'));
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(PRIMARY_BTN_TEXT));
  assert.ok(css.includes(SECONDARY_BTN_BORDER));

  for (const file of ['./voiceOsSpeechLoop.js', './voiceOsFirstVisitGuide.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /\bBadge\b/);
    assert.doesNotMatch(src, /\binnerHTML\b|insertAdjacentHTML/);
    assert.doesNotMatch(src, /z-index\s*:\s*-?\d|zIndex\s*[:=]\s*['"]?\d/i);
    assert.doesNotMatch(src, /overflow-wrap\s*:\s*anywhere/i);
    assert.doesNotMatch(src, /\bisVisible\s*\(\s*\)\s*\{/);
    assert.doesNotMatch(src, /background(?:-color)?\s*:\s*(?:black|#000(?:000)?\b|#2c1f14|#3b2a1a|rgb\(\s*0\s*,\s*0\s*,\s*0)/i);
  }
});
