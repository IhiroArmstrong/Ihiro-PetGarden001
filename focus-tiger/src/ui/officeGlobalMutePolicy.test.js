/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T139 · Office global true-mute + cold-start Silent / With Yin's voice choice.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  YIN_SPEAKS_WITH_YOU_STORAGE_KEY,
  getColdStartVoiceChoice,
  hasColdStartVoiceChoice,
  isOfficeGlobalMuteEnabled,
  isYinGlobalMuteActive,
  isYinSpeaksWithYouEnabled,
  markColdStartVoiceChoicePending,
  readYinSpeaksWithYouPref,
  setColdStartVoiceChoice,
  setOfficeGlobalMuteEnabled,
  setYinSpeaksWithYouEnabled,
  shouldAllowYinSpeech
} from '../core/yinSpeaksWithYouPreference.js';
import { createYinRequiredLineSpeech } from '../core/yinRequiredLineSpeech.js';
import { createColdStartBrandLineSpeech } from '../core/coldStartBrandLineSpeech.js';
import { createYinSceneLineSpeech } from '../core/yinSceneLineSpeech.js';
import { speakSystemTts } from '../core/systemTtsBridge.js';
import { mountColdStartVoiceChoice } from './coldStartVoiceChoiceUI.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()]
  };
}

function macShell(storage) {
  const spoken = [];
  let stops = 0;
  const systemTts = {
    speak: (payload) => {
      spoken.push(payload);
      return Promise.resolve({ ok: true });
    },
    stop: () => {
      stops += 1;
      return Promise.resolve();
    },
    getGate: async () => ({ ok: true, gatePassed: true })
  };
  return {
    globalObj: { desktopShell: { isDesktop: true, systemTts }, localStorage: storage },
    spoken,
    stops: () => stops
  };
}

test('T139 state lives strictly inside the existing yin-speaks key (0 new keys)', () => {
  const storage = memStorage();
  markColdStartVoiceChoicePending(storage);
  assert.deepEqual(storage.keys(), [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]);
  assert.equal(getColdStartVoiceChoice(storage), 'pending');
  setColdStartVoiceChoice('silent', storage);
  assert.deepEqual(storage.keys(), [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]);
  const stored = JSON.parse(storage.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY));
  assert.equal(stored.coldStartVoiceChoice, 'silent');
  assert.equal(stored.officeGlobalMute, true);
  setColdStartVoiceChoice('voice', storage);
  assert.deepEqual(storage.keys(), [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]);
  setOfficeGlobalMuteEnabled(true, storage);
  assert.deepEqual(storage.keys(), [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]);
});

test('T139 legacy payload keeps default ON; pending / silent / mute block speech', () => {
  const legacy = memStorage({ [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]: JSON.stringify({ enabled: true }) });
  assert.equal(shouldAllowYinSpeech(legacy), true);
  assert.equal(isYinSpeaksWithYouEnabled(legacy), true);

  const storage = memStorage();
  assert.equal(shouldAllowYinSpeech(storage), true);
  markColdStartVoiceChoicePending(storage);
  assert.equal(shouldAllowYinSpeech(storage), false);
  assert.equal(isYinSpeaksWithYouEnabled(storage), false);
  assert.equal(hasColdStartVoiceChoice(storage), false);

  setColdStartVoiceChoice('silent', storage);
  assert.equal(isOfficeGlobalMuteEnabled(storage), true);
  assert.equal(isYinGlobalMuteActive(storage), true);
  assert.equal(shouldAllowYinSpeech(storage), false);

  setColdStartVoiceChoice('voice', storage);
  assert.equal(isOfficeGlobalMuteEnabled(storage), false);
  assert.equal(shouldAllowYinSpeech(storage), true);
  assert.equal(isYinSpeaksWithYouEnabled(storage), true);
  assert.equal(hasColdStartVoiceChoice(storage), true);

  // Existing scene preference writes preserve the T139 fields.
  setYinSpeaksWithYouEnabled(storage, false);
  assert.equal(getColdStartVoiceChoice(storage), 'voice');
  assert.equal(readYinSpeaksWithYouPref(storage).enabled, false);
  setYinSpeaksWithYouEnabled(storage, true);
  assert.equal(isYinSpeaksWithYouEnabled(storage), true);
});

test('T139 global mute ON silences required-line, brand-line, scene and bridge speech', async () => {
  const storage = memStorage();
  setColdStartVoiceChoice('voice', storage);
  setOfficeGlobalMuteEnabled(true, storage);
  const shell = macShell(storage);

  createYinRequiredLineSpeech({ globalObj: shell.globalObj }).start('Hello there.');
  createColdStartBrandLineSpeech({ globalObj: shell.globalObj }).start();
  createYinSceneLineSpeech({ globalObj: shell.globalObj, storage }).start('A quiet line.');
  speakSystemTts({ text: 'Confide reply', locale: 'en-US', globalObj: shell.globalObj });
  await wait(15);
  assert.equal(shell.spoken.length, 0);

  setOfficeGlobalMuteEnabled(false, storage);
  createYinRequiredLineSpeech({ globalObj: shell.globalObj }).start('Hello again.');
  await wait(15);
  assert.equal(shell.spoken.length, 1);
});

test('T139 cold start: pending is silent, Silent stays silent, voice enables speech', async () => {
  const storage = memStorage();
  markColdStartVoiceChoicePending(storage);
  let shell = macShell(storage);
  createColdStartBrandLineSpeech({ globalObj: shell.globalObj }).start();
  createYinRequiredLineSpeech({ globalObj: shell.globalObj }).start('Greeting.');
  speakSystemTts({ text: 'Anything', locale: 'en-US', globalObj: shell.globalObj });
  await wait(15);
  assert.equal(shell.spoken.length, 0, 'before the user picks, nothing speaks');

  setColdStartVoiceChoice('silent', storage);
  shell = macShell(storage);
  createColdStartBrandLineSpeech({ globalObj: shell.globalObj }).start();
  createYinSceneLineSpeech({ globalObj: shell.globalObj, storage }).start('Line.');
  await wait(15);
  assert.equal(shell.spoken.length, 0, 'Silent keeps 100% silence');
  assert.equal(isOfficeGlobalMuteEnabled(storage), true);

  setColdStartVoiceChoice('voice', storage);
  shell = macShell(storage);
  createColdStartBrandLineSpeech({ globalObj: shell.globalObj }).start();
  await wait(15);
  assert.equal(shell.spoken.length, 1, "With Yin's voice enables speech");
});

test('T139 turning the scene toggle back ON clears Silent / global mute', () => {
  const storage = memStorage();
  setColdStartVoiceChoice('silent', storage);
  setYinSpeaksWithYouEnabled(storage, true);
  assert.equal(isOfficeGlobalMuteEnabled(storage), false);
  assert.equal(getColdStartVoiceChoice(storage), 'voice');
  assert.equal(shouldAllowYinSpeech(storage), true);
});

test('T139 corrupted payload falls back safely', () => {
  const storage = memStorage({ [YIN_SPEAKS_WITH_YOU_STORAGE_KEY]: '{broken' });
  assert.equal(shouldAllowYinSpeech(storage), true);
  assert.doesNotThrow(() => setColdStartVoiceChoice('silent', storage));
  assert.equal(shouldAllowYinSpeech(storage), false);
});

// ---- UI ----

class El {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.listeners = {};
    this.hidden = false;
    this.className = '';
    this.textContent = '';
    this.parent = null;
    this.id = '';
  }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  appendChild(n) { this.append(n); return n; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  click() {
    const event = { stopped: false, preventDefault() {}, stopPropagation() { this.stopped = true; } };
    for (const fn of this.listeners.click || []) fn(event);
    if (!event.stopped && this.parent) this.parent.bubble?.(event);
    return event;
  }
  bubble(event) { for (const fn of this.listeners.click || []) fn(event); if (!event.stopped && this.parent) this.parent.bubble?.(event); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
  contains(n) { return this === n || this.children.some((c) => c.contains(n)); }
  insertBefore(n) { this.append(n); }
}

function fakeDoc() {
  const doc = {
    createElement: (tag) => new El(tag, doc),
    getElementById: (id) => find(doc.head, id) || find(doc.body, id)
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  doc.documentElement = doc.body;
  return doc;
}
function find(el, id) {
  if (!el) return null;
  if (el.id === id) return el;
  for (const c of el.children) { const hit = find(c, id); if (hit) return hit; }
  return null;
}

test('T139 choice UI: pending on show, Silent / voice persist, clicks do not bubble', () => {
  const doc = fakeDoc();
  const storage = memStorage();
  let stageClicks = 0;
  doc.body.addEventListener('click', () => { stageClicks += 1; });
  const picks = [];
  const choice = mountColdStartVoiceChoice(doc.body, {
    storage,
    placement: 'stage',
    onChoice: (c) => picks.push(c)
  });
  assert.equal(choice.sync(), true);
  assert.equal(choice.choiceShown(), true);
  assert.equal(getColdStartVoiceChoice(storage), 'pending');
  assert.equal(shouldAllowYinSpeech(storage), false);

  choice.silentBtn.click();
  assert.equal(stageClicks, 0, 'choice click must not trigger stage skip');
  assert.deepEqual(picks, ['silent']);
  assert.equal(getColdStartVoiceChoice(storage), 'silent');
  assert.equal(choice.choiceShown(), false);

  const again = mountColdStartVoiceChoice(doc.body, { storage, placement: 'card' });
  assert.equal(again.sync(), false, 'already chosen: not offered again');
  assert.equal(again.choiceShown(), false);
});

test('T139 choice UI: With Yin\'s voice records voice and unmutes', () => {
  const doc = fakeDoc();
  const storage = memStorage();
  const choice = mountColdStartVoiceChoice(doc.body, { storage, placement: 'card' });
  choice.sync();
  choice.voiceBtn.click();
  assert.equal(getColdStartVoiceChoice(storage), 'voice');
  assert.equal(isOfficeGlobalMuteEnabled(storage), false);
  assert.equal(shouldAllowYinSpeech(storage), true);
});

test('T139 choice UI uses shared button tokens and :lang(ja) phrase wrapping', () => {
  const src = readFileSync(new URL('./coldStartVoiceChoiceUI.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/buttonStyles\.js'/);
  for (const token of ['PRIMARY_BTN_BG', 'PRIMARY_BTN_BG_HOVER', 'PRIMARY_BTN_TEXT', 'PRIMARY_BTN_BORDER', 'SECONDARY_BTN_BG', 'SECONDARY_BTN_TEXT']) {
    assert.ok(src.includes(token), token);
  }
  assert.match(src, /:lang\(ja\)[\s\S]*word-break:\s*auto-phrase/);
  assert.match(src, /overflow-wrap:\s*anywhere/);
  assert.match(src, /line-break:\s*strict/);
  const slice = JSON.parse(readFileSync(new URL('../locales/slices/t139-office-global-mute-voice-choice.json', import.meta.url), 'utf8'));
  assert.equal(slice.en.T139_VOICE_CHOICE_SILENT, 'Silent');
  assert.equal(slice.en.T139_VOICE_CHOICE_WITH_VOICE, "With Yin's voice");
  assert.equal(slice.zh.T139_VOICE_CHOICE_SILENT, '静音');
  assert.ok(slice.ja.T139_VOICE_CHOICE_WITH_VOICE);
  for (const stage of ['../ui/ColdStartOpeningStageUI.js', '../ui/ColdStartGoalCardUI.js']) {
    assert.match(readFileSync(new URL(stage, import.meta.url), 'utf8'), /mountColdStartVoiceChoice/);
  }
});
