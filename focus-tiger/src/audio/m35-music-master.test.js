/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AmbientSoundscapeController,
  AMBIENT_TRACK_OFF,
  AMBIENT_TRACK_MORNING_STILLNESS,
  AMBIENT_PREF_STORAGE_KEY,
  DEFAULT_AMBIENT_TRACK_ID,
  normalizeAmbientPref
} from './AmbientSoundscapeController.js';

const here = dirname(fileURLToPath(import.meta.url));
const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');
const ciSrc = readFileSync(join(here, '../ui/ContemplativeInquiryUI.js'), 'utf8');

function createMockAudio() {
  const listeners = new Map();
  return {
    loop: false,
    preload: '',
    volume: 1,
    muted: false,
    paused: true,
    src: '',
    currentTime: 0,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn();
    },
    async play() {
      this.paused = false;
      this.dispatch('play');
      this.dispatch('playing');
    },
    pause() {
      this.paused = true;
      this.dispatch('pause');
    },
    load() {},
    removeAttribute(name) {
      if (name === 'src') this.src = '';
    }
  };
}

function createMapStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function makeCtrl(pref) {
  const storage = createMapStorage({
    [AMBIENT_PREF_STORAGE_KEY]: JSON.stringify(pref)
  });
  const audio = createMockAudio();
  const ctrl = new AmbientSoundscapeController({
    audio,
    storage,
    mountToDocument: false
  });
  return { ctrl, storage, audio };
}

test('M-35 normalizeAmbientPref defaults enabled to false', () => {
  assert.equal(normalizeAmbientPref(null).enabled, false);
  assert.equal(normalizeAmbientPref({}).enabled, false);
});

test('M-35 default enabled false: Focus startSittingMusic does not auto-play', async () => {
  const { ctrl, storage } = makeCtrl({
    enabled: false,
    trackId: AMBIENT_TRACK_MORNING_STILLNESS
  });
  const prefBefore = storage.getItem(AMBIENT_PREF_STORAGE_KEY);
  ctrl.startSession();
  const started = await ctrl.startSittingMusic();
  assert.equal(started, false);
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
});

test('M-35 default enabled false: practice ephemeral does not auto-play', async () => {
  const { ctrl, storage } = makeCtrl({
    enabled: false,
    trackId: 'box-breathing-cadence'
  });
  const prefBefore = storage.getItem(AMBIENT_PREF_STORAGE_KEY);
  const started = await ctrl.startPracticeAmbientEphemeral();
  assert.equal(started, false);
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
});

test('M-35 enabled true + valid preset: Focus auto-plays and endSession stops without mutating pref', async () => {
  const { ctrl, storage } = makeCtrl({
    enabled: true,
    trackId: 'box-breathing-cadence'
  });
  const prefBefore = storage.getItem(AMBIENT_PREF_STORAGE_KEY);
  ctrl.startSession();
  const started = await ctrl.startSittingMusic();
  assert.equal(started, true);
  assert.equal(ctrl.isAudiblePlaying(), true);
  assert.equal(ctrl.getTrackId(), 'box-breathing-cadence');
  ctrl.endSession();
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
  assert.equal(JSON.parse(prefBefore).enabled, true);
});

test('M-35 enabled true + valid preset: practice ephemeral auto-plays and stop clears audible', async () => {
  const { ctrl, storage } = makeCtrl({
    enabled: true,
    trackId: AMBIENT_TRACK_MORNING_STILLNESS
  });
  const prefBefore = storage.getItem(AMBIENT_PREF_STORAGE_KEY);
  const started = await ctrl.startPracticeAmbientEphemeral();
  assert.equal(started, true);
  assert.equal(ctrl.isAudiblePlaying(), true);
  ctrl.stopPlaybackEphemeral();
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
});

test('M-35 enabled true + Off preset stays silent for auto-play paths', async () => {
  const { ctrl } = makeCtrl({
    enabled: true,
    trackId: AMBIENT_TRACK_OFF
  });
  ctrl.startSession();
  assert.equal(await ctrl.startSittingMusic(), false);
  assert.equal(await ctrl.startPracticeAmbientEphemeral(), false);
  assert.equal(ctrl.isAudiblePlaying(), false);
});

test('M-35 Sit with a question session toggle plays with default fallback and never mutates enabled', async () => {
  const { ctrl, storage } = makeCtrl({
    enabled: false,
    trackId: AMBIENT_TRACK_OFF
  });
  const prefBefore = storage.getItem(AMBIENT_PREF_STORAGE_KEY);
  const on = await ctrl.toggleSessionAmbientEphemeral();
  assert.equal(on, true);
  assert.equal(ctrl.isAudiblePlaying(), true);
  assert.equal(ctrl.getTrackId(), DEFAULT_AMBIENT_TRACK_ID);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
  assert.equal(JSON.parse(prefBefore).enabled, false);

  const off = await ctrl.toggleSessionAmbientEphemeral();
  assert.equal(off, false);
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(storage.getItem(AMBIENT_PREF_STORAGE_KEY), prefBefore);
});

test('M-35 main wires gated ambient for Focus, Breath, Recover, and Sit with a question', () => {
  assert.match(mainSrc, /ambientSoundscape\.startSittingMusic\(\)/);
  assert.equal(
    (mainSrc.match(/startPracticeAmbientEphemeral/g) || []).length,
    4
  );
  assert.match(mainSrc, /onPracticeStart:[\s\S]*?startPracticeAmbientEphemeral/);
  assert.match(mainSrc, /onSitStart:[\s\S]*?startPracticeAmbientEphemeral/);
  assert.match(mainSrc, /onSitEnd:[\s\S]*?stopPlaybackEphemeral/);
  assert.match(
    mainSrc,
    /onToggleSitMusic:[\s\S]*?toggleSessionAmbientEphemeral/
  );
});

test('M-35 ContemplativeInquiryUI renders sit music toggle beside End early', () => {
  assert.match(ciSrc, /contemplative-inquiry-sit-music/);
  assert.match(ciSrc, /contemplative-inquiry-card__sit-actions/);
  assert.match(ciSrc, /onToggleSitMusic/);
  assert.match(ciSrc, /onSitStart/);
  assert.match(ciSrc, /onSitEnd/);
  assert.match(ciSrc, /aria-pressed/);
  assert.match(ciSrc, /CI_EX1_MUSIC_ON_ARIA/);
  assert.match(ciSrc, /_leaveSitMusic/);
});
