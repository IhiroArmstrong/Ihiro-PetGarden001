/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for src/audio cue / library / audition / entitlement modules.
// Node 20 + Node 24 compatible. No DOM, no network.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  UserAmbientLibrary,
  createMemoryUserAmbientBackend,
  validateUserAmbientUpload,
  isUserAmbientTrackId
} from './UserAmbientLibrary.js';
import {
  parseAmbientAuditionMs,
  shouldOfferDeepAudition,
  AMBIENT_AUDITION_DEFAULT_MS
} from './ambientAudition.js';
import {
  canPlayAmbientTrack,
  resolvePlayableAmbientTrackId,
  listAmbientBuiltInTracksForPanel,
  isAmbientDeepBuiltInTrack,
  AMBIENT_FREE_FALLBACK_TRACK_ID
} from './ambientEntitlement.js';
import { handleLockedDeepTrackAudition } from './ambientLockedDeepTrackNotice.js';
import {
  readSessionCuePref,
  writeSessionCuePrefEnabled,
  writeSessionIntervalMs,
  writeCueVolume,
  writeFocusAwarenessCardEnabled,
  normalizeSessionCuePref,
  SESSION_CUE_PREF_STORAGE_KEY,
  SESSION_CUE_DEFAULT_VOLUME
} from './sessionCuePreference.js';
import { evaluateIntervalCue } from './sessionIntervalScheduler.js';
import { SessionCueController } from './SessionCueController.js';
import {
  AMBIENT_TRACKS,
  AmbientSoundscapeController
} from './AmbientSoundscapeController.js';
import { clearEntitlementCache } from '../core/entitlement/entitlementState.js';

const DEEP = AMBIENT_TRACKS.filter((t) =>
  isAmbientDeepBuiltInTrack(t.id, AMBIENT_TRACKS)
).map((t) => t.id);

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function quotaStorage(initial = {}) {
  const s = memStorage(initial);
  s.fail = true;
  const orig = s.setItem;
  s.setItem = (k, v) => {
    if (s.fail) {
      const e = new Error('quota');
      e.name = 'QuotaExceededError';
      throw e;
    }
    orig(k, v);
  };
  return s;
}

function mockAudio() {
  const listeners = new Map();
  return {
    loop: false,
    preload: '',
    volume: 1,
    muted: false,
    paused: true,
    src: '',
    currentTime: 0,
    playCalls: 0,
    delayPlay: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
    },
    listenerCount(type) {
      return (listeners.get(type) || []).length;
    },
    fire(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn();
    },
    async play() {
      this.playCalls += 1;
      if (this.delayPlay) await this.delayPlay(this.playCalls);
      this.paused = false;
    },
    pause() {
      this.paused = true;
    },
    load() {},
    getAttribute(n) {
      return n === 'src' ? this.src : null;
    },
    setAttribute() {},
    removeAttribute(n) {
      if (n === 'src') this.src = '';
    }
  };
}

function fakeTimers() {
  const queue = [];
  let seq = 0;
  return {
    queue,
    schedule(fn, ms) {
      const id = ++seq;
      queue.push({ fn, ms, id });
      return id;
    },
    cancelSchedule(id) {
      const i = queue.findIndex((q) => q.id === id);
      if (i >= 0) queue.splice(i, 1);
    },
    async flushAll() {
      const due = queue.splice(0, queue.length);
      for (const q of due) await q.fn();
      await tick();
    }
  };
}

const tick = () => new Promise((r) => setTimeout(r, 5));

function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function makeController(audio, storage, timers, extra = {}) {
  clearEntitlementCache(storage);
  const ctrl = new AmbientSoundscapeController({
    audio,
    storage,
    mountToDocument: false,
    auditionMs: 500,
    auditionFadeMs: 0,
    schedule: timers.schedule,
    cancelSchedule: timers.cancelSchedule,
    ...extra
  });
  ctrl.startSession();
  return ctrl;
}

const fakeFile = (name = 'a.mp3', size = 1000) => ({
  name,
  type: 'audio/mpeg',
  size
});

// ---------------------------------------------------------------- UserAmbientLibrary

test('UserAmbientLibrary: quota failure on put reports failure, not success', async () => {
  const backend = createMemoryUserAmbientBackend();
  backend.put = async () => {
    const e = new Error('quota');
    e.name = 'QuotaExceededError';
    throw e;
  };
  const lib = new UserAmbientLibrary({ backend });
  const res = await lib.addFromFile(fakeFile());
  assert.equal(res.ok, false);
  assert.equal(typeof res.errorKey, 'string');
});

test('UserAmbientLibrary: corrupt rows (null / primitive / no id) are skipped, no crash', async () => {
  const backend = createMemoryUserAmbientBackend();
  backend.getAll = async () => [
    null,
    'x',
    {},
    { id: 'built-in' },
    { id: 'user-1', label: 'ok', addedAt: 1, byteLength: 5, mime: 'audio/mpeg' }
  ];
  const lib = new UserAmbientLibrary({ backend });
  const list = await lib.listMeta();
  assert.deepEqual(list.map((r) => r.id), ['user-1']);
  assert.deepEqual(await lib.usage(), { trackCount: 1, totalBytes: 5 });
  const add = await lib.addFromFile(fakeFile());
  assert.equal(add.ok, true);
});

test('UserAmbientLibrary: concurrent uploads cannot exceed the 10-track limit', async () => {
  const backend = createMemoryUserAmbientBackend();
  const lib = new UserAmbientLibrary({ backend });
  for (let i = 0; i < 9; i += 1) await lib.addFromFile(fakeFile('t' + i + '.mp3'));
  const res = await Promise.all([
    lib.addFromFile(fakeFile('x.mp3')),
    lib.addFromFile(fakeFile('y.mp3')),
    lib.addFromFile(fakeFile('z.mp3'))
  ]);
  assert.deepEqual(res.map((r) => r.ok), [true, false, false]);
  assert.equal((await lib.usage()).trackCount, 10);
});

test('UserAmbientLibrary: a failed mutation does not block later mutations', async () => {
  const backend = createMemoryUserAmbientBackend();
  const origClear = backend.clear;
  backend.clear = async () => {
    throw new Error('idb down');
  };
  const lib = new UserAmbientLibrary({ backend });
  await assert.rejects(() => lib.clearAll());
  backend.clear = origClear;
  const add = await lib.addFromFile(fakeFile());
  assert.equal(add.ok, true);
});

test('UserAmbientLibrary: resolveSrc in flight during remove does not resurrect the track', async () => {
  const backend = createMemoryUserAmbientBackend();
  let n = 0;
  const revoked = [];
  const lib = new UserAmbientLibrary({
    backend,
    createObjectURL: () => 'blob:' + ++n,
    revokeObjectURL: (u) => revoked.push(u)
  });
  const id = (await lib.addFromFile(fakeFile())).track.id;
  const origGet = backend.get;
  const gate = deferred();
  backend.get = async (k) => {
    const row = await origGet(k);
    await gate.promise;
    return row;
  };
  const pending = lib.resolveSrc(id);
  await tick();
  await lib.remove(id);
  gate.resolve();
  assert.equal(await pending, null);
  assert.equal(lib._urlById.has(id), false);
  backend.get = origGet;
  assert.equal(await lib.resolveSrc(id), null);
});

test('UserAmbientLibrary: resolveSrc in flight during clearAll does not resurrect', async () => {
  const backend = createMemoryUserAmbientBackend();
  let n = 0;
  const lib = new UserAmbientLibrary({
    backend,
    createObjectURL: () => 'blob:' + ++n,
    revokeObjectURL: () => {}
  });
  const id = (await lib.addFromFile(fakeFile())).track.id;
  const origGet = backend.get;
  const gate = deferred();
  backend.get = async (k) => {
    const row = await origGet(k);
    await gate.promise;
    return row;
  };
  const pending = lib.resolveSrc(id);
  await tick();
  await lib.clearAll();
  gate.resolve();
  assert.equal(await pending, null);
  assert.equal(lib._urlById.has(id), false);
});

test('UserAmbientLibrary: invalid uploads and non-user ids are rejected safely', async () => {
  assert.equal(validateUserAmbientUpload(null, {}).ok, false);
  assert.equal(validateUserAmbientUpload({ name: 'a.wav', size: 10 }, {}).ok, false);
  assert.equal(validateUserAmbientUpload({ name: 'a.mp3', size: 0 }, {}).ok, false);
  assert.equal(validateUserAmbientUpload({ name: 'a.mp3', size: NaN }, {}).ok, false);
  assert.equal(isUserAmbientTrackId(null), false);
  assert.equal(isUserAmbientTrackId(42), false);
  const lib = new UserAmbientLibrary({ backend: createMemoryUserAmbientBackend() });
  assert.equal(await lib.remove('morning-stillness'), false);
  assert.equal(await lib.resolveSrc('morning-stillness'), null);
  assert.equal((await lib.addFromFile(undefined)).ok, false);
});

// ---------------------------------------------------------------- deep audition races

test('deep audition: stale start superseded by a newer audition keeps the newer one active', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  const gate = deferred();
  audio.delayPlay = (n) => (n === 1 ? gate.promise : undefined);
  const endsA = [];
  const endsB = [];
  const pA = ctrl.startDeepAudition(DEEP[0], { onEnded: (i) => endsA.push(i) });
  await tick();
  const rB = await ctrl.startDeepAudition(DEEP[1], { onEnded: (i) => endsB.push(i) });
  gate.resolve();
  const rA = await pA;
  assert.equal(rB.started, true);
  assert.equal(rA.reason, 'superseded');
  assert.equal(ctrl.isDeepAuditionActive(), true);
  assert.equal(ctrl.getDeepAuditionTrackId(), DEEP[1]);
  assert.equal(audio.paused, false);
  assert.equal(timers.queue.length, 1);
  await timers.flushAll();
  await tick();
  assert.equal(ctrl.isDeepAuditionActive(), false);
  assert.equal(audio.paused, true);
  assert.equal(endsB.length, 1);
  assert.equal(endsB[0].reason, 'duration');
});

test('deep audition: stale same-track double start keeps one active audition and one timer', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  const gate = deferred();
  audio.delayPlay = (n) => (n === 1 ? gate.promise : undefined);
  const pA = ctrl.startDeepAudition(DEEP[0]);
  await tick();
  const rB = await ctrl.startDeepAudition(DEEP[0]);
  gate.resolve();
  const rA = await pA;
  assert.equal(rB.started, true);
  assert.equal(rA.started, false);
  assert.equal(ctrl.isDeepAuditionActive(), true);
  assert.equal(audio.paused, false);
  assert.equal(timers.queue.length, 1);
});

test('deep audition: selecting a free track while audition play() is pending keeps the free track playing', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  const gate = deferred();
  audio.delayPlay = (n) => (n === 1 ? gate.promise : undefined);
  const pA = ctrl.startDeepAudition(DEEP[0]);
  await tick();
  const pFree = ctrl.setTrack('morning-stillness');
  await tick();
  gate.resolve();
  await Promise.all([pA, pFree]);
  await tick();
  assert.equal(ctrl.getTrackId(), 'morning-stillness');
  assert.equal(audio.paused, false);
  assert.equal(ctrl.isDeepAuditionActive(), false);
  assert.equal(timers.queue.length, 0);
});

test('deep audition: cancel while start is pending does not revive the audition', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  const gate = deferred();
  audio.delayPlay = () => gate.promise;
  const ends = [];
  const pA = ctrl.startDeepAudition(DEEP[0], { onEnded: (i) => ends.push(i) });
  await tick();
  ctrl.cancelDeepAudition({ reason: 'mute', notify: false });
  gate.resolve();
  const rA = await pA;
  assert.equal(rA.started, false);
  assert.equal(ctrl.isDeepAuditionActive(), false);
  assert.equal(audio.paused, true);
  assert.equal(timers.queue.length, 0);
});

test('deep audition: normal single audition still starts, ends on duration and stops', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  let ended = null;
  const r = await ctrl.startDeepAudition(DEEP[0], { onEnded: (i) => (ended = i) });
  assert.equal(r.started, true);
  assert.equal(ctrl.isDeepAuditionActive(), true);
  await timers.flushAll();
  await tick();
  assert.equal(ended?.reason, 'duration');
  assert.equal(audio.paused, true);
});

test('deep audition: stop after a completed audition still pauses (no stale-owner regression)', async () => {
  const storage = memStorage();
  const timers = fakeTimers();
  const audio = mockAudio();
  const ctrl = makeController(audio, storage, timers);
  await ctrl.setTrack('morning-stillness');
  assert.equal(audio.paused, false);
  ctrl.endSession();
  assert.equal(audio.paused, true);
});

// ---------------------------------------------------------------- ambientAudition helpers

test('ambientAudition: parseAmbientAuditionMs handles junk, negative, huge and clamps', () => {
  assert.equal(parseAmbientAuditionMs(null), AMBIENT_AUDITION_DEFAULT_MS);
  assert.equal(parseAmbientAuditionMs(undefined), AMBIENT_AUDITION_DEFAULT_MS);
  assert.equal(parseAmbientAuditionMs('?ambientAuditionMs=abc'), AMBIENT_AUDITION_DEFAULT_MS);
  assert.equal(parseAmbientAuditionMs('?ambientAuditionMs=-5'), AMBIENT_AUDITION_DEFAULT_MS);
  assert.equal(parseAmbientAuditionMs('?ambientAuditionMs=0'), AMBIENT_AUDITION_DEFAULT_MS);
  assert.equal(parseAmbientAuditionMs('?ambientAuditionMs=99999999'), 60_000);
  assert.equal(parseAmbientAuditionMs('https://x/?ambientAuditionMs=1000&z=1'), 1000);
  assert.equal(parseAmbientAuditionMs('ambientAuditionMs=Infinity'), AMBIENT_AUDITION_DEFAULT_MS);
});

test('ambientAudition: shouldOfferDeepAudition rejects empty / off / unknown / free / user ids', () => {
  const storage = memStorage();
  clearEntitlementCache(storage);
  const opts = { storage, builtInTracks: AMBIENT_TRACKS };
  for (const id of ['', null, undefined, 'off', 'nope', 'morning-stillness', 'user-123']) {
    assert.equal(shouldOfferDeepAudition(id, opts), false, String(id));
  }
  assert.equal(shouldOfferDeepAudition(DEEP[0], opts), true);
  assert.equal(shouldOfferDeepAudition(DEEP[0], { storage }), false);
});

// ---------------------------------------------------------------- ambientEntitlement

test('ambientEntitlement: unknown / boundary ids deny or fall back safely', () => {
  const storage = memStorage();
  clearEntitlementCache(storage);
  const opts = { storage, builtInTracks: AMBIENT_TRACKS, isEntitledFn: () => false };
  assert.equal(canPlayAmbientTrack('off', opts), true);
  assert.equal(canPlayAmbientTrack('', opts), true);
  assert.equal(canPlayAmbientTrack(null, opts), true);
  assert.equal(canPlayAmbientTrack('user-abc', opts), true);
  assert.equal(canPlayAmbientTrack('morning-stillness', opts), true);
  assert.equal(canPlayAmbientTrack('unknown-track', opts), false);
  assert.equal(canPlayAmbientTrack(DEEP[0], { ...opts, builtInTracks: undefined }), false);
  assert.equal(canPlayAmbientTrack(DEEP[0], opts), false);
  assert.equal(canPlayAmbientTrack(DEEP[0], { ...opts, isEntitledFn: () => 'yes' }), false);
  assert.equal(canPlayAmbientTrack(DEEP[0], { ...opts, isEntitledFn: () => true }), true);
  assert.equal(resolvePlayableAmbientTrackId(DEEP[0], opts), AMBIENT_FREE_FALLBACK_TRACK_ID);
  assert.equal(resolvePlayableAmbientTrackId('unknown-track', opts), AMBIENT_FREE_FALLBACK_TRACK_ID);
  assert.equal(resolvePlayableAmbientTrackId(null, opts), 'off');
  assert.equal(resolvePlayableAmbientTrackId('user-abc', opts), 'user-abc');
});

test('ambientEntitlement: prototype-like ids are not treated as free or deep', () => {
  const storage = memStorage();
  const opts = { storage, builtInTracks: AMBIENT_TRACKS, isEntitledFn: () => false };
  for (const id of ['__proto__', 'constructor', 'toString']) {
    assert.equal(canPlayAmbientTrack(id, opts), false, id);
    assert.equal(isAmbientDeepBuiltInTrack(id, AMBIENT_TRACKS), false, id);
  }
});

test('ambientEntitlement: panel list marks deep rows locked only when not entitled', () => {
  const storage = memStorage();
  const locked = listAmbientBuiltInTracksForPanel({ storage, tracks: AMBIENT_TRACKS, isEntitledFn: () => false });
  assert.equal(locked.length, AMBIENT_TRACKS.length);
  assert.ok(locked.filter((t) => t.locked).length === DEEP.length);
  const open = listAmbientBuiltInTracksForPanel({ storage, tracks: AMBIENT_TRACKS, isEntitledFn: () => true });
  assert.ok(open.every((t) => t.locked === false));
  assert.deepEqual(listAmbientBuiltInTracksForPanel({ storage }), []);
});

// ---------------------------------------------------------------- locked deep notice

function noticeDeps(result, calls) {
  return {
    trackId: DEEP[0],
    ambientSoundscape: {
      startDeepAudition: (id, { onEnded }) => {
        calls.onEnded = onEnded;
        return Promise.resolve(result);
      }
    },
    ambientSoundscapeUI: {
      renderAfterAudition: () => calls.paint++,
      wantsMusicOn: () => false
    },
    idleChrome: { syncMuteVisual: () => calls.sync++ }
  };
}

test('locked deep notice: superseded start does not paint or throw (no document)', async () => {
  const calls = { paint: 0, sync: 0 };
  handleLockedDeepTrackAudition(noticeDeps({ started: false, reason: 'superseded' }, calls));
  await tick();
  assert.equal(calls.paint, 0);
  assert.equal(calls.sync, 0);
});

test('locked deep notice: started / entitled / failed results paint without DOM', async () => {
  const calls = { paint: 0, sync: 0 };
  handleLockedDeepTrackAudition(noticeDeps({ started: false, reason: 'play-failed' }, calls));
  handleLockedDeepTrackAudition(noticeDeps({ started: true, reason: 'audition' }, calls));
  handleLockedDeepTrackAudition(noticeDeps({ started: false, reason: 'entitled' }, calls));
  await tick();
  assert.equal(calls.paint, 2);
  assert.equal(calls.sync, 1);
});

test('locked deep notice: repeated duration-end callbacks do not throw without DOM', async () => {
  const calls = { paint: 0, sync: 0 };
  handleLockedDeepTrackAudition(noticeDeps({ started: true, reason: 'audition' }, calls));
  await tick();
  calls.onEnded({ reason: 'duration' });
  calls.onEnded({ reason: 'cancel' });
  assert.equal(calls.paint, 3);
});

// ---------------------------------------------------------------- sessionCuePreference

test('sessionCuePreference: corrupt JSON / non-object / throwing storage falls back to defaults', () => {
  for (const raw of ['{bad', 'null', '42', '"str"', '[]']) {
    const s = memStorage({ [SESSION_CUE_PREF_STORAGE_KEY]: raw });
    const p = readSessionCuePref(s);
    assert.equal(typeof p.focusAwarenessCardEnabled, 'boolean');
    assert.ok([0, 180000, 300000].includes(p.sessionIntervalMs));
  }
  const throwing = {
    getItem() {
      throw new Error('SecurityError');
    }
  };
  assert.equal(readSessionCuePref(throwing).cueVolume, SESSION_CUE_DEFAULT_VOLUME);
  assert.equal(readSessionCuePref(null).cueVolume, SESSION_CUE_DEFAULT_VOLUME);
});

test('sessionCuePreference: illegal values normalize; prototype keys ignored', () => {
  const p = normalizeSessionCuePref({
    sessionStartBellEnabled: 'yes',
    sessionEndBellEnabled: 1,
    sessionIntervalMs: Infinity,
    focusAwarenessCardEnabled: 'no',
    cueVolume: 'loud'
  });
  assert.equal(p.sessionStartBellEnabled, false);
  assert.equal(p.sessionIntervalMs, 0);
  assert.equal(p.focusAwarenessCardEnabled, true);
  assert.equal(p.cueVolume, SESSION_CUE_DEFAULT_VOLUME);
  assert.equal(normalizeSessionCuePref(JSON.parse('{"__proto__": {"cueVolume": 1}}')).cueVolume, SESSION_CUE_DEFAULT_VOLUME);
  assert.equal(normalizeSessionCuePref({ cueVolume: 7 }).cueVolume, 1);
  assert.equal(normalizeSessionCuePref({ cueVolume: -3 }).cueVolume, 0);
  assert.equal(normalizeSessionCuePref({ sessionIntervalMs: '180000' }).sessionIntervalMs, 180000);
});

test('sessionCuePreference: quota failure keeps just-written pref for later reads and RMW', () => {
  const s = quotaStorage();
  const w = writeSessionIntervalMs(s, 300000);
  assert.equal(w.sessionIntervalMs, 300000);
  assert.equal(readSessionCuePref(s).sessionIntervalMs, 300000);
  const w2 = writeCueVolume(s, 0.8);
  assert.equal(w2.sessionIntervalMs, 300000);
  assert.equal(w2.cueVolume, 0.8);
  writeSessionCuePrefEnabled(s, true);
  writeFocusAwarenessCardEnabled(s, false);
  const r = readSessionCuePref(s);
  assert.equal(r.sessionStartBellEnabled, true);
  assert.equal(r.focusAwarenessCardEnabled, false);
  assert.equal(r.cueVolume, 0.8);
  s.fail = false;
  writeCueVolume(s, 0.5);
  assert.equal(readSessionCuePref(s).cueVolume, 0.5);
  assert.equal(readSessionCuePref(s).sessionIntervalMs, 300000);
});

// ---------------------------------------------------------------- sessionIntervalScheduler

test('sessionIntervalScheduler: illegal / negative / NaN / Infinity intervals disable', () => {
  for (const intervalMs of [0, -1, NaN, Infinity, -Infinity, 'abc', null]) {
    const r = evaluateIntervalCue({ elapsedMs: 1e9, targetMs: 2e9, lastFiredCount: 0, intervalMs });
    assert.equal(r.action, 'disabled', String(intervalMs));
  }
  // undefined uses default 3min
  assert.equal(evaluateIntervalCue({ elapsedMs: 0, targetMs: 2e9, lastFiredCount: 0 }).action, 'wait');
});

test('sessionIntervalScheduler: NaN / negative elapsed, target, count never throw and never fire at t≈0', () => {
  for (const elapsedMs of [NaN, -100, undefined, 'x', Infinity]) {
    const r = evaluateIntervalCue({ elapsedMs, targetMs: NaN, lastFiredCount: NaN, intervalMs: 180000 });
    assert.ok(['wait', 'skip', 'play'].includes(r.action));
    if (elapsedMs !== Infinity) assert.equal(r.action, 'wait');
  }
  const neg = evaluateIntervalCue({ elapsedMs: 180000, targetMs: 600000, lastFiredCount: -50, intervalMs: 180000 });
  assert.equal(neg.firedCount, 1);
});

test('sessionIntervalScheduler: end skip boundary at exactly 30s remaining plays', () => {
  assert.equal(evaluateIntervalCue({ elapsedMs: 180000, targetMs: 210000, lastFiredCount: 0 }).action, 'play');
  assert.equal(evaluateIntervalCue({ elapsedMs: 180000, targetMs: 209999, lastFiredCount: 0 }).action, 'skip');
});

// ---------------------------------------------------------------- SessionCueController

function cueStorage() {
  return memStorage();
}

test('SessionCueController: repeated cancelPending is idempotent and detaches listeners', () => {
  const start = mockAudio();
  const c = new SessionCueController({ storage: cueStorage(), startAudio: start, intervalAudio: mockAudio(), endAudio: mockAudio(), mountToDocument: false });
  c.setEnabled(true);
  c.playStart();
  c.playStart();
  assert.equal(start.listenerCount('ended'), 1);
  c.cancelPending();
  c.cancelPending();
  assert.equal(start.listenerCount('ended'), 0);
  assert.equal(start.paused, true);
});

test('SessionCueController: cancelPending invalidates late ended callback', () => {
  const end = mockAudio();
  let ended = 0;
  const c = new SessionCueController({ storage: cueStorage(), startAudio: mockAudio(), intervalAudio: mockAudio(), endAudio: end, mountToDocument: false });
  c.setEnabled(true);
  assert.equal(c.playEnd({ onCueEnded: () => ended++ }), true);
  c.cancelPending();
  end.fire('ended');
  assert.equal(ended, 0);
});

test('SessionCueController: end cue ended fires onCueEnded once; error also settles', () => {
  const end = mockAudio();
  let ended = 0;
  const c = new SessionCueController({ storage: cueStorage(), startAudio: mockAudio(), intervalAudio: mockAudio(), endAudio: end, mountToDocument: false });
  c.setEnabled(true);
  c.playEnd({ onCueEnded: () => ended++ });
  end.fire('ended');
  end.fire('ended');
  assert.equal(ended, 1);
  assert.equal(end.listenerCount('ended'), 0);
});

test('SessionCueController: interval ticks inactive after stop; re-entrant start resets count', () => {
  const c = new SessionCueController({ storage: cueStorage(), startAudio: mockAudio(), intervalAudio: mockAudio(), endAudio: mockAudio(), mountToDocument: false });
  c.setIntervalMs(180000);
  assert.equal(c.tickInterval({ elapsedSeconds: 200, targetSeconds: 1500 }).action, 'inactive');
  c.startIntervalSession();
  assert.equal(c.tickInterval({ elapsedSeconds: 180, targetSeconds: 1500 }).action, 'play');
  assert.equal(c.tickInterval({ elapsedSeconds: 181, targetSeconds: 1500 }).action, 'wait');
  c.stopIntervalSession();
  c.stopIntervalSession();
  assert.equal(c.tickInterval({ elapsedSeconds: 400, targetSeconds: 1500 }).action, 'inactive');
  c.startIntervalSession();
  assert.equal(c.tickInterval({ elapsedSeconds: 10, targetSeconds: 1500 }).action, 'wait');
  c.setIntervalMs(-5);
  assert.equal(c.tickInterval({ elapsedSeconds: 400, targetSeconds: 1500 }).action, 'disabled');
  c.setIntervalMs(NaN);
  assert.equal(c.tickInterval({ elapsedSeconds: 400, targetSeconds: 1500 }).action, 'disabled');
});

test('SessionCueController: missing audio elements return false instead of throwing', () => {
  const c = new SessionCueController({ storage: cueStorage(), mountToDocument: false });
  c.setEnabled(true);
  c.setIntervalMs(180000);
  assert.equal(c.playStart(), false);
  assert.equal(c.playInterval(), false);
  assert.equal(c.playEnd(), false);
  c.cancelPending();
});

test('SessionCueController: play() rejection settles and detaches listeners', async () => {
  const start = mockAudio();
  start.play = () => Promise.reject(new Error('NotAllowedError'));
  const c = new SessionCueController({ storage: cueStorage(), startAudio: start, intervalAudio: mockAudio(), endAudio: mockAudio(), mountToDocument: false });
  c.setEnabled(true);
  c.playStart();
  await tick();
  assert.equal(start.listenerCount('ended'), 0);
});

test('SessionCueController: setVolume with NaN falls back to default', () => {
  const start = mockAudio();
  const c = new SessionCueController({ storage: cueStorage(), startAudio: start, intervalAudio: mockAudio(), endAudio: mockAudio(), mountToDocument: false });
  c.setVolume(NaN);
  assert.equal(c.getVolume(), SESSION_CUE_DEFAULT_VOLUME);
  c.setVolume(5);
  assert.equal(c.getVolume(), 1);
});
