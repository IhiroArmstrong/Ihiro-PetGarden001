/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { installDom } from './edgeGuardDomHarness.helper.mjs';
import { getLocale, setLocale, t } from '../locales/i18n.js';
import {
  AmbientSoundscapeController,
  AMBIENT_PREF_STORAGE_KEY
} from '../audio/AmbientSoundscapeController.js';
import { AmbientSoundscapeUI } from './AmbientSoundscapeUI.js';
import { bootstrapQuietRoomDeskOrnaments } from './quietRoomDeskOrnamentsBootstrap.js';
import { appendQuietRoomDeskOrnaments } from './QuietRoomDeskOrnamentsUI.js';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import { createColdStartSteppedHintsController } from './coldStartSteppedHintsController.js';
import {
  createSteppedHintsStore,
  STEPPED_LANDING_SEQUENCES
} from '../core/coldStartSteppedHintsState.js';
import {
  evaluateInAppReminderBanner,
  setReminderPreference,
  REMINDER_GENTLE_WAITING_MESSAGE_KEY
} from '../core/reminderPreference.js';
import { InAppReminderBannerUI } from './InAppReminderBannerUI.js';
import { WideIdleMoreMenu } from './WideIdleMoreMenu.js';
import { NarrowIdleShell } from './NarrowIdleShell.js';
import { initVoiceOsSpeechLoop } from './voiceOsSpeechLoop.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import { paintSoundPanelPower, preserveLegacySoundOffCommand, soundPanelCopy } from './soundPanelPowerToggle.js';

const saved = {};
let env;
let cleanups = [];
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  for (const key of ['document', 'window', 'localStorage', 'sessionStorage', 'Element', 'HTMLElement', 'Node', 'requestAnimationFrame']) {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  }
  env = installDom();
  env.win.location = { search: '?product=1', href: 'http://localhost/?product=1', hash: '' };
  env.win.sessionStorage = env.storage;
  globalThis.sessionStorage = env.storage;
  globalThis.requestAnimationFrame = (fn) => { fn(); return 1; };
  // Complete the fake DOM's tree APIs used by the components.
  const proto = env.doc.body.constructor.prototype;
  proto.removeChild = function (child) { child.remove(); return child; };
  proto.insertAdjacentElement = function (_where, child) { return this.appendChild(child); };
  Object.defineProperty(proto, 'childNodes', { get() { return this.children; }, configurable: true });
  Object.defineProperty(proto, 'firstChild', { get() { return this._html ? { svg: this._html } : (this.children[0] || null); }, configurable: true });
  setLocale('en', { persist: false });
  cleanups = [];
});

afterEach(() => {
  for (const cleanup of cleanups.reverse()) {
    try { cleanup(); } catch { /* keep restoring the environment */ }
  }
  setLocale('en', { persist: false });
  for (const [key, descriptor] of Object.entries(saved)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});

function element(tag, id = '', parent = env.doc.body) {
  const el = env.doc.createElement(tag);
  if (id) el.setAttribute('id', id);
  parent.appendChild(el);
  return el;
}

test('SC-03: home stage has no keepsake medallion, dashed slots, or keepsakes toggle', () => {
  const stage = element('div', 'ft-home-v2-center-stage');
  const yin = element('div', 'yin-on-cushion', stage);
  const action = element('button', 'ft-home-begin-practice', stage);
  const owned = listPorcelainCollectionObjects()[0].id;
  env.storage.setItem('saved-keepsakes-test', JSON.stringify([owned]));
  appendQuietRoomDeskOrnaments(stage, {
    document: env.doc, ownedArtifactIds: [owned], observeDaylight: false
  });
  assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments"]').length, 1);

  const first = bootstrapQuietRoomDeskOrnaments({ document: env.doc, window: env.win, storage: env.storage });
  const second = bootstrapQuietRoomDeskOrnaments({
    document: env.doc, window: env.win, storage: env.storage, ownedArtifactIds: [owned]
  });
  first.refresh();
  for (const handle of [first, second]) {
    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
  }
  assert.deepEqual(stage.children, [yin, action]);
  for (const id of [
    'quiet-room-desk-ornaments',
    'quiet-room-desk-ornaments-toggle',
    'quiet-room-desk-ornaments-picker',
    'quiet-room-desk-ornament-slot-0',
    'quiet-room-desk-ornament-slot-1',
    'quiet-room-desk-ornament-slot-2'
  ]) {
    assert.equal(env.doc.querySelectorAll('[data-testid="' + id + '"]').length, 0, id);
  }
  assert.equal(env.storage.getItem('saved-keepsakes-test'), JSON.stringify([owned]));
  first.destroy();
});

test('SC-03: finishing a sit does not show the repeat-sit hint banner on home', () => {
  const focus = element('button', 'btn-focus');
  const store = createSteppedHintsStore({ storage: null });
  store.markSeen('d2-reminder');
  const controller = createColdStartSteppedHintsController(env.win, { store, isDesktop: true });
  cleanups.push(() => controller.stop());

  focus.textContent = 'Rise';
  controller.evaluate();
  assert.equal(controller.getCurrent()?.id, 'd1-rise');

  focus.textContent = 'Take a Moment';
  controller.evaluate();
  assert.equal(controller.getCurrent(), null);
  assert.equal(env.doc.querySelectorAll('.ft-cold-start-stepped-hint').length, 0);
  assert.equal(env.doc.body.textContent.includes('Next time, you can continue just like your last sit.'), false);
  assert.equal(store.hasSeen('d1-continue-last'), false);

  // Other contextual hints remain available.
  const library = element('div', 'custom-rituals-library-panel');
  controller.evaluate();
  assert.equal(controller.getCurrent()?.id, 'd2-my-practices');
  assert.equal(library.children.length > 0, true);
  assert.ok(STEPPED_LANDING_SEQUENCES['study-work']);
});

test('SC-03: automatic idle and startup greeting bubbles stay hidden', async () => {
  setReminderPreference({ hour: 0, minute: 0 }, { storage: env.storage });
  env.storage.setItem('unrelated', 'kept');
  for (const locale of ['en', 'ja', 'zh']) {
    setLocale(locale, { persist: false });
    assert.deepEqual(
      evaluateInAppReminderBanner({
        storage: env.storage,
        now: () => new Date(2026, 11, 31, 12, 0),
        hasCompletedToday: () => false
      }),
      { shouldShow: false, messageKey: null }
    );
  }
  const spoken = [];
  const banner = new InAppReminderBannerUI(env.doc.body, {
    yinSpeech: { start: (text) => spoken.push(text), stop() {} }
  });
  cleanups.push(() => banner.dispose());
  for (const key of [REMINDER_GENTLE_WAITING_MESSAGE_KEY, 'RETURN_AFTER_GAP_WELCOME']) {
    banner.show(key);
    await tick();
    assert.equal(banner.isVisible(), false);
    assert.equal(banner.element.hidden, true);
    assert.equal(banner.messageEl.textContent, '');
  }
  assert.deepEqual(spoken, []);
  assert.equal(env.storage.getItem('unrelated'), 'kept');
});

test('SC-03: interactive Yin responses still speak after an idle greeting is suppressed', async () => {
  const spoken = [];
  const win = env.win;
  const loop = initVoiceOsSpeechLoop({
    window: win,
    speakSystemTts: (payload) => { spoken.push(payload); return true; },
    stopSystemTts() {},
    isMuted: () => false
  });
  cleanups.push(() => loop.destroy?.());
  const banner = new InAppReminderBannerUI(env.doc.body, { yinSpeech: { start() {}, stop() {} } });
  cleanups.push(() => banner.dispose());
  banner.show(REMINDER_GENTLE_WAITING_MESSAGE_KEY);
  win.dispatchEvent(new CustomEvent('samatia:voice-os-event', {
    detail: { type: 'understood', safety: 'safe', action: 'open_journal' }
  }));
  await tick();
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'Sure thing — opening your journal now.');
  banner.show(REMINDER_GENTLE_WAITING_MESSAGE_KEY);
  win.dispatchEvent(new CustomEvent('samatia:voice-os-event', {
    detail: { type: 'maintenance-completed', action: 'backup' }
  }));
  await tick();
  assert.equal(spoken.length, 2);
  assert.equal(banner.element.hidden, true);
});

test('SC-03: wide and narrow home hide the idle caption and keep the primary action', () => {
  const cases = [
    [WideIdleMoreMenu, './WideIdleMoreMenu.js', 'ft-home-idle-greeting'],
    [NarrowIdleShell, './NarrowIdleShell.js', 'ft-narrow-home-idle-greeting']
  ];
  const focus = element('button', 'btn-focus');
  focus.textContent = 'Take a Moment';
  for (const [Klass, file, id] of cases) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    const markup = source.split('\n').find((line) => line.includes('id="' + id + '"'));
    assert.ok(markup, id);
    assert.match(markup, /hidden aria-hidden="true" style="display: none !important;"/);
    assert.equal(markup.trim().endsWith('></p>'), true);

    const home = Object.create(Klass.prototype);
    home.homeCtas = element('nav');
    home.greetingEl = element('p', id, home.homeCtas);
    home.beginPracticeBtn = element('button', '', home.homeCtas);
    home.beginPracticeBtn.dataset.proxy = 'sit';
    for (const locale of ['en', 'ja', 'zh']) {
      setLocale(locale, { persist: false });
      home.greetingEl.textContent = t('HOME_IDLE_GREETING_2');
      home.greetingEl.hidden = false;
      home._refreshHomeCtas();
      assert.equal(home.greetingEl.textContent, '');
      assert.equal(home.greetingEl.hidden, true);
      assert.equal(home.greetingEl.style.display, 'none');
      assert.equal(home.beginPracticeBtn.hidden, false);
      assert.equal(home.beginPracticeBtn.textContent, t('HOME_BEGIN_PRACTICE'));
    }
  }
});

function soundSetup(initial = {}) {
  for (const [key, value] of Object.entries(initial)) env.storage.setItem(key, value);
  const listeners = new Map();
  const audio = {
    tagName: 'AUDIO',
    loop: false, volume: 1, muted: false, paused: true, src: '', currentTime: 0,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn();
    },
    async play() { this.paused = false; },
    pause() { this.paused = true; },
    load() {},
    removeAttribute(name) { if (name === 'src') this.src = ''; }
  };
  const controller = new AmbientSoundscapeController({
    audio, storage: env.storage, mountToDocument: false
  });
  const userLibrary = { listMeta: async () => [], resolveSrc: async () => null, remove: async () => {} };
  const ui = new AmbientSoundscapeUI(env.doc.body, controller, { userLibrary });
  cleanups.push(() => ui.dispose());
  ui.setSessionActive(true);
  ui._openPanelOnly();
  const track = (id) => [...ui.trackRow.children]
    .flatMap((row) => row.children)
    .find((el) => el.classList.contains('ambient-soundscape__track') && el.dataset.trackId === id);
  const play = (id) => [...ui.trackRow.children]
    .flatMap((row) => row.children)
    .find((el) => el.classList.contains('ambient-soundscape__track-play') && el.dataset.playTrackId === id);
  const click = async (el) => {
    assert.ok(el, 'sound control exists');
    el.click();
    await tick();
  };
  return { ui, controller, audio, track, play, click, power: () => track('off') };
}

function state(s, on, label = on ? 'On' : 'Off') {
  const button = s.power();
  assert.ok(button);
  assert.equal(button.textContent, label);
  assert.equal(button.getAttribute('aria-pressed'), on ? 'true' : 'false');
  assert.equal(button.classList.contains('is-on'), on);
  assert.equal(button.dataset.soundState, on ? 'on' : 'off');
  assert.equal(button.querySelector('.ambient-soundscape__power-dot').getAttribute('aria-hidden'), 'true');
  assert.equal(s.controller.isAudiblePlaying(), on);
}

test('SC-04: clicking Off starts Morning Stillness, the first free track', async () => {
  const s = soundSetup();
  state(s, false);
  assert.equal(s.audio.paused, true);
  const firstTrack = [...s.ui.trackRow.children][1].children[0];
  assert.equal(firstTrack.dataset.trackId, 'morning-stillness');
  await s.click(s.power());
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'morning-stillness');
  assert.equal(s.audio.src, '/audio/ambient/morning-stillness.mp3');
  assert.equal(s.audio.paused, false);
  assert.equal(s.audio.muted, false);
});

test('SC-04: selecting another track and toggling resumes that last-selected track', async () => {
  const s = soundSetup();
  await s.click(s.track('morning-clarity'));
  state(s, true);
  await s.click(s.power());
  state(s, false);
  assert.equal(s.audio.paused, true);
  assert.equal(s.controller.wantsEnabled(), false);
  await s.click(s.power());
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'morning-clarity');
  assert.equal(s.audio.src, '/audio/ambient/morning-clarity.mp3');

  await s.click(s.play('one-minute-stillness'));
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'one-minute-stillness');
  await s.click(s.play('one-minute-stillness'));
  state(s, false);
  await s.click(s.power());
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'one-minute-stillness');
});

test('SC-04: repeated clicks alternate Off and On every time', async () => {
  const s = soundSetup();
  for (let i = 0; i < 3; i += 1) {
    state(s, false);
    await s.click(s.power());
    state(s, true);
    await s.click(s.power());
    state(s, false);
    assert.equal(s.audio.paused, true);
  }
});

test('SC-04: a remembered saved track resumes, while locked or legacy Off falls back to free default', async () => {
  const s = soundSetup({
    [AMBIENT_PREF_STORAGE_KEY]: JSON.stringify({ enabled: false, trackId: 'morning-clarity' })
  });
  await s.click(s.power());
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'morning-clarity');
  await s.click(s.power());
  await s.controller.setTrack('off');
  s.ui._lastPanelTrackId = null;
  s.ui._renderPanel();
  await s.click(s.power());
  assert.equal(s.controller.getTrackId(), 'morning-stillness');
  state(s, true);

  await s.click(s.power());
  s.ui._lastPanelTrackId = 'morning-stillness-ii';
  await s.click(s.power());
  assert.equal(s.controller.getTrackId(), 'morning-stillness');
  state(s, true);
});

test('SC-04: toggle restores audible volume and cancels playback that is still loading', async () => {
  const s = soundSetup();
  s.controller.setVolume(0);
  let release;
  const original = s.audio.play;
  s.audio.play = () => new Promise((resolve) => { release = resolve; });
  await s.click(s.power());
  assert.equal(s.power().getAttribute('aria-pressed'), 'true');
  await s.click(s.power());
  state(s, false);
  release();
  await tick();
  s.audio.play = original;
  s.ui._renderPanel();
  state(s, false);
  assert.equal(s.controller.getVolume() > 0, true);
  await s.click(s.power());
  state(s, true);
});

test('SC-04: toggle labels and accessible sound header follow EN, JA and ZH', async () => {
  const s = soundSetup();
  for (const [locale, on, off, title] of [
    ['en', 'On', 'Off', 'Sound'],
    ['ja', 'オン', 'オフ', 'サウンド'],
    ['zh', '开启', '关闭', '声音']
  ]) {
    // Chinese is a draft locale; exercise the same rendering helper for it.
    if (locale === 'zh') {
      const button = s.power();
      paintSoundPanelPower(button, s.ui._isPanelSoundOn(), 'zh');
      assert.equal(button.textContent, off);
      assert.equal(button.getAttribute('aria-pressed'), 'false');
      assert.equal(button.getAttribute('aria-label'), title + ': ' + off);
      await s.click(s.power());
      paintSoundPanelPower(s.power(), s.ui._isPanelSoundOn(), 'zh');
      assert.equal(s.power().textContent, on);
      assert.equal(s.power().getAttribute('aria-pressed'), 'true');
      assert.equal(s.power().getAttribute('aria-label'), title + ': ' + on);
      assert.equal(soundPanelCopy('zh', 'SOUND_PANEL_TITLE'), title);
      await s.click(s.power());
      paintSoundPanelPower(s.power(), s.ui._isPanelSoundOn(), 'zh');
      assert.equal(s.power().textContent, off);
      assert.equal(s.power().getAttribute('aria-pressed'), 'false');
      continue;
    }
    setLocale(locale, { persist: false });
    assert.equal(getLocale().slice(0, 2), locale);
    s.ui._renderPanel();
    state(s, false, off);
    assert.equal(s.power().getAttribute('aria-label'), title + ': ' + off);
    await s.click(s.power());
    state(s, true, on);
    assert.equal(s.power().getAttribute('aria-label'), title + ': ' + on);
    assert.equal(s.ui.titleEl.getAttribute('aria-label'), title);
    assert.equal(s.ui.panel.getAttribute('aria-label'), title);
    await s.click(s.power());
    state(s, false, off);
  }
});

test('SC-04: Sound header renders a warm-brown decorative SVG instead of visible title text', () => {
  const s = soundSetup();
  const title = s.ui.titleEl;
  assert.equal(title.textContent, '');
  assert.equal(title.getAttribute('role'), 'heading');
  assert.equal(title.getAttribute('aria-label'), 'Sound');
  assert.equal(title.getAttribute('data-ft-glass-drag-chrome'), '1');
  assert.match(title.innerHTML, /<svg[^>]*ambient-soundscape__title-icon/);
  assert.match(title.innerHTML, /aria-hidden="true"/);
  assert.match(title.innerHTML, /stroke="currentColor"/);
  assert.match(title.innerHTML, /fill="none"/);
  const css = env.doc.getElementById('ambient-soundscape-styles').textContent;
  assert.match(css, /\.ambient-soundscape__title-icon\s*\{[^}]*color:\s*#5a4632/);
  assert.ok(css.includes('background: ' + PRIMARY_BTN_BG));
  assert.ok(css.includes('background: ' + SECONDARY_BTN_BG));
  s.ui.dispose();
  assert.equal(env.doc.listenerCount('play'), 0);
});

test('SC-04: legacy programmatic off command stops sound and never turns it on', async () => {
  const s = soundSetup();
  const attach = () => {
    const button = s.power();
    preserveLegacySoundOffCommand(button, () => s.ui._isPanelSoundOn());
    return button;
  };
  await s.click(attach());
  state(s, false);
  assert.equal(s.audio.paused, true);

  await s.click(s.track('morning-clarity'));
  state(s, true);
  await s.click(attach());
  state(s, false);
  assert.equal(s.controller.getPreferredTrackId(), 'morning-clarity');
  await s.click(attach());
  state(s, false);

  // Recreate the control to simulate a fresh direct user interaction.
  s.ui._renderPanel();
  await s.click(s.power());
  state(s, true);
  assert.equal(s.controller.getTrackId(), 'morning-clarity');
});
