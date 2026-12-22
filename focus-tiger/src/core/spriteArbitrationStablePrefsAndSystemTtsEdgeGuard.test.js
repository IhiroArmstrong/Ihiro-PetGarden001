/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave F edge guards: sprite channel arbitration, stable breath / companion /
 * practice-config prefs, and System TTS announcements / bridge / preference.
 * Pure Node, offline. Storage keys are only referenced through exported constants.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STATES } from './StateManager.js';
import {
  SPRITE_OCCUPANCY,
  SPRITE_SOURCES,
  arbitrateSpriteChannel,
  dormantDeltaFromDecision,
  normalizeSpriteChannelContext,
  occupancyHoldsParrotMessenger,
  releaseRiseHoldOccupancy,
  resolveBootSpriteOccupancy,
  resolveSessionEndSpriteOccupancy,
  resolveVisibilitySpriteOccupancy
} from './spriteChannelArbitration.js';
import {
  noteBreathMinutesChipChosen,
  onBreathSessionBeginStablePrefs,
  onCompanionSessionBeginStablePrefs,
  readStoredCompanionModePreference,
  rejectStableBreathNotQuite,
  resolveHighlightBreathMinutes,
  resolveStableBreathMinutes,
  resolveStableCompanionMode,
  setBreathStableAwaitingVoteFromChip
} from './stableBreathCompanionPrefs.js';
import {
  clearPracticeConfigAwaitingVote,
  notePracticeConfigManualChange,
  onPracticeConfigSessionBegin,
  readStablePracticeConfigDim,
  rejectStablePracticeConfigNotQuite,
  resolveStablePracticeConfigForContinue
} from './stablePracticeConfigPrefs.js';
import {
  FOCUS_STABLE_DECAY_MS,
  FOCUS_STABLE_SUPPRESS_MS,
  STABLE_PREFS_STORAGE_KEY,
  readStablePrefsState
} from './stablePrefsStore.js';
import {
  COMPANION_MODE_STAY,
  COMPANION_MODE_STORAGE_KEY
} from './FocusSession.js';
import { MICRO_RITUAL_DURATION_MINUTES } from './MicroRitual.js';
import {
  maybeSpeakBreathPhaseCue,
  maybeSpeakFocusEndAnnouncement,
  maybeSpeakPracticeAnnouncement,
  resetPracticeAnnouncementCue
} from './systemTtsAnnouncements.js';
import {
  canOfferPracticeVoice,
  getActiveSystemTtsUtteranceId,
  getSystemTtsBridge,
  hasSystemTtsBridge,
  mapLocaleToTtsLocale,
  resetSystemTtsLifecycleForTests,
  speakSystemTts,
  stopSystemTts,
  subscribeSystemTtsLifecycle
} from './systemTtsBridge.js';
import {
  SYSTEM_TTS_PREF_STORAGE_KEY,
  defaultSystemTtsPref,
  isSystemTtsAnnouncementsEnabled,
  normalizeSystemTtsPref,
  readSystemTtsPref,
  setSystemTtsAnnouncementsEnabled
} from './systemTtsPreference.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'];
const NOON = new Date(2026, 11, 22, 12, 0, 0);

function memStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function quotaError() {
  const err = new Error('quota');
  err.name = 'QuotaExceededError';
  return err;
}

function quotaStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: () => {
      throw quotaError();
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function throwingStorage() {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('SecurityError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    }
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('spriteChannelArbitration edge guards', () => {
  it('unknown / prototype-key intents and sources fall back to keep without throwing', () => {
    for (const bad of [undefined, null, 'str', 5, [], true]) {
      const d = arbitrateSpriteChannel(bad);
      assert.equal(d.occupy, SPRITE_OCCUPANCY.KEEP);
    }
    for (const key of PROTO_KEYS) {
      assert.equal(arbitrateSpriteChannel({ intent: key, source: 'boot' }).occupy, SPRITE_OCCUPANCY.KEEP);
      assert.equal(
        arbitrateSpriteChannel({ intent: SPRITE_OCCUPANCY.DORMANT_ENTER, source: key }).occupy,
        SPRITE_OCCUPANCY.KEEP
      );
      assert.equal(occupancyHoldsParrotMessenger(key), false);
      assert.equal(dormantDeltaFromDecision(key), 'stay');
    }
    assert.equal(({}).polluted, undefined);
  });

  it('busy sessions keep the channel except the Focusing 2B long-away wake', () => {
    for (const sessionState of [STATES.FOCUSING, STATES.CELEBRATE]) {
      for (const intent of [SPRITE_OCCUPANCY.WELCOME, SPRITE_OCCUPANCY.DORMANT_ENTER, SPRITE_OCCUPANCY.PARROT]) {
        assert.equal(
          arbitrateSpriteChannel({ intent, source: SPRITE_SOURCES.BOOT, context: { sessionState } }).reason,
          'busy-session'
        );
      }
    }
    const wake = arbitrateSpriteChannel({
      intent: SPRITE_OCCUPANCY.LONG_AWAY_WAKE,
      source: SPRITE_SOURCES.VISIBILITY,
      context: { sessionState: STATES.FOCUSING }
    });
    assert.equal(wake.occupy, SPRITE_OCCUPANCY.LONG_AWAY_WAKE);
    assert.equal(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.LONG_AWAY_WAKE,
        context: { sessionState: STATES.CELEBRATE }
      }).reason,
      'busy-session'
    );
  });

  it('honesty flow and overlays block non-ceremony sources but ceremonies pass', () => {
    assert.equal(
      arbitrateSpriteChannel({ intent: 'welcome', source: 'boot', context: { honestyFlowOpen: true } }).reason,
      'honesty-flow'
    );
    assert.equal(
      arbitrateSpriteChannel({ intent: 'welcome', source: 'boot', context: { overlayBusy: true } }).reason,
      'overlay-busy'
    );
    assert.equal(
      arbitrateSpriteChannel({ source: SPRITE_SOURCES.SESSION_END, context: { overlayBusy: true } }).occupy,
      SPRITE_OCCUPANCY.CELEBRATE
    );
  });

  it('session-end family never cloaks and payment thanks preempts dormant', () => {
    for (const intent of [SPRITE_OCCUPANCY.DORMANT_ENTER, 'cloak-hold']) {
      assert.equal(
        arbitrateSpriteChannel({ source: SPRITE_SOURCES.SESSION_END, intent }).reason,
        'session-end-never-cloak'
      );
    }
    const thanks = arbitrateSpriteChannel({
      intent: SPRITE_OCCUPANCY.PAYMENT_THANKS,
      source: SPRITE_SOURCES.BOOT,
      context: { sessionState: STATES.DORMANT }
    });
    assert.equal(thanks.occupy, SPRITE_OCCUPANCY.PAYMENT_THANKS);
    assert.equal(thanks.sessionDelta, 'leave-dormant');
  });

  it('parrot yields to dormant and first-paint occupancy', () => {
    assert.equal(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.PARROT,
        source: SPRITE_SOURCES.PARROT,
        context: { sessionState: STATES.DORMANT }
      }).reason,
      'dormant-blocks-parrot'
    );
    for (const occupancy of ['welcome', 'flower', 'morning-wake', 'payment-thanks']) {
      assert.equal(
        arbitrateSpriteChannel({ intent: 'parrot', source: 'parrot', context: { occupancy } }).reason,
        'first-paint-holds-parrot'
      );
    }
    assert.equal(
      arbitrateSpriteChannel({ intent: 'parrot', source: 'parrot', context: { occupancy: 'idle-baseline' } }).occupy,
      SPRITE_OCCUPANCY.PARROT
    );
  });

  it('non-finite / negative hiddenMs and invalid now are normalized', () => {
    for (const hiddenMs of [NaN, Infinity, -Infinity, '5', null]) {
      assert.equal(normalizeSpriteChannelContext({ hiddenMs }).hiddenMs, null);
    }
    assert.equal(normalizeSpriteChannelContext({ idleMs: -1 }).idleMs > 0, true);
    assert.equal(normalizeSpriteChannelContext({ idleMs: NaN }).idleMs > 0, true);
    assert.equal(Number.isFinite(normalizeSpriteChannelContext({ now: new Date(NaN) }).now.getTime()), true);
    assert.equal(Number.isFinite(normalizeSpriteChannelContext({ now: 'bad' }).now.getTime()), true);
    for (const ctx of [null, 'x', { now: new Date(NaN) }, { wellnessBand: '__proto__' }]) {
      assert.equal(typeof resolveBootSpriteOccupancy(ctx).occupy, 'string');
      assert.equal(typeof resolveVisibilitySpriteOccupancy(ctx).occupy, 'string');
    }
    assert.equal(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.DORMANT_ENTER,
        source: SPRITE_SOURCES.VISIBILITY,
        context: { hiddenMs: NaN, now: NOON, lateNight: false }
      }).occupy,
      SPRITE_OCCUPANCY.KEEP
    );
  });

  it('late-night idle does not sleep outside late night unless forced', () => {
    assert.equal(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.DORMANT_ENTER,
        source: SPRITE_SOURCES.LATE_NIGHT_IDLE,
        context: { now: NOON, lateNight: false }
      }).reason,
      'not-late-night'
    );
    assert.equal(
      arbitrateSpriteChannel({
        intent: SPRITE_OCCUPANCY.DORMANT_ENTER,
        source: SPRITE_SOURCES.LATE_NIGHT_IDLE,
        context: { now: NOON, lateNight: false, forceDormant: true }
      }).occupy,
      SPRITE_OCCUPANCY.DORMANT_ENTER
    );
  });

  it('releasing rise-hold is idempotent and leaves other occupancies untouched', () => {
    assert.equal(releaseRiseHoldOccupancy(SPRITE_OCCUPANCY.RISE_HOLD), SPRITE_OCCUPANCY.IDLE_BASELINE);
    assert.equal(
      releaseRiseHoldOccupancy(releaseRiseHoldOccupancy(SPRITE_OCCUPANCY.RISE_HOLD)),
      SPRITE_OCCUPANCY.IDLE_BASELINE
    );
    for (const o of [undefined, null, 'welcome', '__proto__', '']) {
      assert.equal(releaseRiseHoldOccupancy(o), o);
    }
  });

  it('session-end resolver: incomplete holds rise, milestone beats celebrated, repeat is stable', () => {
    assert.equal(resolveSessionEndSpriteOccupancy({ completed: false }).occupy, SPRITE_OCCUPANCY.RISE_HOLD);
    assert.equal(
      resolveSessionEndSpriteOccupancy({ preferMilestoneGlow: true, hasCelebratedToday: true }).occupy,
      SPRITE_OCCUPANCY.MILESTONE
    );
    assert.equal(resolveSessionEndSpriteOccupancy({ hasCelebratedToday: true }).occupy, SPRITE_OCCUPANCY.LIGHT_COMPLETE);
    assert.deepEqual(resolveSessionEndSpriteOccupancy(), resolveSessionEndSpriteOccupancy({}));
  });
});

describe('stableBreathCompanionPrefs edge guards', () => {
  it('corrupt JSON / non-object stable state falls back to defaults', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42']) {
      const st = memStorage({ [STABLE_PREFS_STORAGE_KEY]: raw });
      assert.equal(resolveStableBreathMinutes(st), null);
      assert.equal(resolveHighlightBreathMinutes(st), MICRO_RITUAL_DURATION_MINUTES);
      assert.equal(resolveStableCompanionMode(st), null);
    }
    const bad = throwingStorage();
    assert.equal(resolveStableBreathMinutes(bad), null);
    assert.equal(readStoredCompanionModePreference(bad), COMPANION_MODE_STAY);
  });

  it('invalid companion mode values (incl. prototype keys) fall back to stay', () => {
    for (const raw of ['{bad', ...PROTO_KEYS, '{"mode":"__proto__"}', '{"mode":5}', 'null']) {
      const st = memStorage({ [COMPANION_MODE_STORAGE_KEY]: raw });
      assert.equal(readStoredCompanionModePreference(st), COMPANION_MODE_STAY);
    }
    const st = memStorage({
      [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({ companionMode: { mode: 'constructor', lastUsedAt: Date.now() } })
    });
    assert.equal(resolveStableCompanionMode(st), null);
  });

  it('non-positive / non-finite stored breath minutes are dropped', () => {
    for (const minutes of [0, -3, 'abc', null]) {
      const st = memStorage({
        [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({ breathMinutes: { minutes, lastUsedAt: Date.now() } })
      });
      assert.equal(resolveStableBreathMinutes(st), null, String(minutes));
    }
  });

  it('quota failure does not throw and keeps in-session learning via pending state', () => {
    const q = quotaStorage();
    assert.doesNotThrow(() => setBreathStableAwaitingVoteFromChip(true, q));
    let last;
    for (let i = 0; i < 3; i += 1) {
      q && setBreathStableAwaitingVoteFromChip(true, q);
      last = onBreathSessionBeginStablePrefs({ minutes: 5, storage: q, at: Date.now() + i });
      assert.equal(last.countedVote, true);
    }
    assert.equal(last.promoted, true);
    assert.equal(resolveStableBreathMinutes(q), 5);
    assert.doesNotThrow(() => rejectStableBreathNotQuite(q));
    assert.equal(resolveStableBreathMinutes(q), null);
  });

  it('invalid begin minutes are normalized and prototype-key companion modes count as stay', () => {
    const st = memStorage();
    for (const minutes of [NaN, Infinity, -1, 'x', undefined]) {
      setBreathStableAwaitingVoteFromChip(true, st);
      assert.doesNotThrow(() => onBreathSessionBeginStablePrefs({ minutes, storage: st }));
    }
    const rows = readStablePrefsState(st).breathVoteWindow || [];
    for (const row of rows) assert.equal(Number.isFinite(row.minutes), true);
    for (const mode of PROTO_KEYS) {
      assert.doesNotThrow(() => onCompanionSessionBeginStablePrefs({ mode, storage: st }));
    }
    const mode = resolveStableCompanionMode(st);
    assert.equal(mode === null || typeof mode === 'string', true);
  });

  it('decayed breath dim is cleared; suppressed breath resolves null until suppression ends', () => {
    const now = Date.now();
    const st = memStorage({
      [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({
        breathMinutes: { minutes: 5, lastUsedAt: now - FOCUS_STABLE_DECAY_MS - 1000 }
      })
    });
    assert.equal(resolveStableBreathMinutes(st, now), null);
    const st2 = memStorage();
    rejectStableBreathNotQuite(st2, now);
    assert.equal(resolveStableBreathMinutes(st2, now + 1), null);
    assert.equal(readStablePrefsState(st2).breathSuppressUntil, now + FOCUS_STABLE_SUPPRESS_MS);
  });

  it('chip note normalizes illegal minutes against the highlight', () => {
    const st = memStorage();
    const note = noteBreathMinutesChipChosen({ minutes: 'junk', storage: st });
    assert.equal(typeof note.acceptedHighlight, 'boolean');
    assert.equal(note.acceptedHighlight, !note.recordedQualifying);
  });
});

describe('stablePracticeConfigPrefs edge guards', () => {
  it('corrupt JSON / wrong-shape storage resolves to null', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '42', JSON.stringify({ practiceConfig: { signature: '   ' } })]) {
      const st = memStorage({ [STABLE_PREFS_STORAGE_KEY]: raw });
      assert.equal(resolveStablePracticeConfigForContinue(st), null);
      assert.equal(readStablePracticeConfigDim(st), null);
    }
    assert.equal(resolveStablePracticeConfigForContinue(throwingStorage()), null);
  });

  it('prototype-key signatures are kept as plain strings without pollution', () => {
    for (const signature of ['__proto__', 'constructor']) {
      const st = memStorage({
        [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({ practiceConfig: { signature, lastUsedAt: Date.now() } })
      });
      assert.equal(resolveStablePracticeConfigForContinue(st).signature, signature);
    }
    assert.equal({}.polluted, undefined);
    assert.equal(Object.prototype.polluted, undefined);
  });

  it('null / primitive recipes do not throw and produce a string signature vote', () => {
    for (const recipe of [null, undefined, {}, 'x', 5, { templateId: '__proto__' }]) {
      const st = memStorage();
      notePracticeConfigManualChange(st);
      const res = onPracticeConfigSessionBegin({ recipe, storage: st });
      assert.equal(res.countedVote, true);
      const rows = readStablePrefsState(st).practiceVoteWindow;
      assert.equal(rows.length, 1);
      assert.equal(typeof rows[0].signature, 'string');
    }
  });

  it('quota failure is isolated; pending state still records votes in-session', () => {
    const q = quotaStorage();
    assert.doesNotThrow(() => notePracticeConfigManualChange(q));
    assert.doesNotThrow(() => onPracticeConfigSessionBegin({ recipe: {}, storage: q }));
    assert.equal(readStablePrefsState(q).practiceVoteWindow.length, 1);
    assert.doesNotThrow(() => clearPracticeConfigAwaitingVote(q));
    assert.doesNotThrow(() => rejectStablePracticeConfigNotQuite(q));
  });

  it('invalid reject timestamp falls back to now; suppression hides continue', () => {
    const st = memStorage();
    const before = Date.now();
    rejectStablePracticeConfigNotQuite(st, 'bad');
    const until = readStablePrefsState(st).practiceSuppressUntil;
    assert.equal(until >= before + FOCUS_STABLE_SUPPRESS_MS, true);
    assert.equal(resolveStablePracticeConfigForContinue(st), null);
  });

  it('decayed practice config is cleared on read', () => {
    const now = Date.now();
    const st = memStorage({
      [STABLE_PREFS_STORAGE_KEY]: JSON.stringify({
        practiceConfig: { signature: 'tmpl:official.default', lastUsedAt: now - FOCUS_STABLE_DECAY_MS - 5 }
      })
    });
    assert.equal(readStablePracticeConfigDim(st, now), null);
    assert.equal(readStablePrefsState(st).practiceConfig, undefined);
  });
});

function makeBridgeGlobal(state) {
  const calls = [];
  const bridge = {
    speak(payload) {
      calls.push(['speak', payload.text, payload.locale]);
      if (state.mode === 'syncThrow') throw new Error('speak');
      if (state.mode === 'reject') return Promise.reject(new Error('speak'));
      if (state.mode === 'notok') return Promise.resolve({ ok: false });
      if (state.mode === 'superseded') return Promise.resolve({ superseded: true });
      return Promise.resolve({ ok: true });
    },
    stop() {
      calls.push(['stop']);
      if (state.mode === 'stopThrow') throw new Error('stop');
      return Promise.resolve();
    }
  };
  return { calls, globalObj: { desktopShell: { isDesktop: true, systemTts: bridge } } };
}

describe('systemTtsBridge edge guards', () => {
  it('missing bridge / throwing desktopShell getter degrade without throwing', () => {
    for (const g of [{}, null, { desktopShell: null }, { desktopShell: { systemTts: 'x' } }]) {
      assert.equal(getSystemTtsBridge(g), null);
      assert.equal(hasSystemTtsBridge(g), false);
      assert.equal(speakSystemTts({ text: 'hi', globalObj: g }), false);
      assert.equal(stopSystemTts(g), false);
      assert.equal(canOfferPracticeVoice({ globalObj: g }), false);
    }
    const throwing = {
      get desktopShell() {
        throw new Error('boom');
      }
    };
    assert.equal(getSystemTtsBridge(throwing), null);
    assert.equal(speakSystemTts({ text: 'hi', globalObj: throwing }), false);
  });

  it('empty / whitespace text never dispatches', () => {
    const state = { mode: 'ok' };
    const { calls, globalObj } = makeBridgeGlobal(state);
    for (const text of ['', '   ', null, undefined]) {
      assert.equal(speakSystemTts({ text, globalObj }), false);
    }
    assert.equal(speakSystemTts(), false);
    assert.deepEqual(calls, []);
  });

  it('abnormal locales map to en-US, ja* maps to ja-JP', () => {
    for (const l of [undefined, null, '', 'fr', '__proto__', 5, {}]) {
      assert.equal(mapLocaleToTtsLocale(l), 'en-US');
    }
    for (const l of ['ja', 'JA', 'ja-JP']) assert.equal(mapLocaleToTtsLocale(l), 'ja-JP');
  });

  it('newest speak wins: older utterance ends as stopped, late settlement ignored', async () => {
    resetSystemTtsLifecycleForTests();
    const events = [];
    subscribeSystemTtsLifecycle((e) => events.push(e.type + ':' + e.utteranceId));
    subscribeSystemTtsLifecycle(() => {
      throw new Error('listener');
    });
    assert.equal(typeof subscribeSystemTtsLifecycle(null), 'function');
    const { globalObj } = makeBridgeGlobal({ mode: 'ok' });
    assert.equal(speakSystemTts({ text: 'one', globalObj }), true);
    assert.equal(speakSystemTts({ text: 'two', globalObj }), true);
    await tick();
    await tick();
    assert.deepEqual(events, ['speaking:1', 'stopped:1', 'speaking:2', 'done:2']);
    assert.equal(getActiveSystemTtsUtteranceId(), null);
  });

  it('stop is idempotent and emits stopped once', async () => {
    resetSystemTtsLifecycleForTests();
    const events = [];
    const off = subscribeSystemTtsLifecycle((e) => events.push(e.type));
    const { calls, globalObj } = makeBridgeGlobal({ mode: 'ok' });
    speakSystemTts({ text: 'one', globalObj });
    assert.equal(stopSystemTts(globalObj), true);
    assert.equal(stopSystemTts(globalObj), true);
    await tick();
    await tick();
    assert.equal(events.filter((e) => e === 'stopped').length, 1);
    assert.equal(calls.filter((c) => c[0] === 'stop').length >= 2, true);
    assert.equal(getActiveSystemTtsUtteranceId(), null);
    off();
  });

  it('speak / stop bridge failures are isolated and end the utterance', async () => {
    for (const [mode, expected] of [
      ['syncThrow', 'error'],
      ['reject', 'error'],
      ['notok', 'error'],
      ['superseded', 'stopped'],
      ['stopThrow', 'done']
    ]) {
      resetSystemTtsLifecycleForTests();
      const events = [];
      const off = subscribeSystemTtsLifecycle((e) => events.push(e.type));
      const { globalObj } = makeBridgeGlobal({ mode });
      assert.equal(speakSystemTts({ text: 'm', globalObj }), true);
      await tick();
      await tick();
      assert.deepEqual(events, ['speaking', expected], mode);
      assert.equal(getActiveSystemTtsUtteranceId(), null);
      off();
    }
  });
});

describe('systemTtsAnnouncements edge guards', () => {
  const enabled = () =>
    memStorage({ [SYSTEM_TTS_PREF_STORAGE_KEY]: JSON.stringify({ announcementsEnabled: true }) });

  it('empty text, disabled switch and missing bridge never dispatch', () => {
    resetPracticeAnnouncementCue();
    const { calls, globalObj } = makeBridgeGlobal({ mode: 'ok' });
    for (const text of ['', '   ', null, undefined]) {
      assert.equal(maybeSpeakPracticeAnnouncement({ text, storage: enabled(), globalObj }), false);
    }
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hi', storage: memStorage(), globalObj }), false);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hi', storage: enabled(), globalObj: {} }), false);
    assert.equal(maybeSpeakPracticeAnnouncement(), false);
    assert.deepEqual(calls, []);
    assert.equal(maybeSpeakBreathPhaseCue({ inhale: true }), false);
  });

  it('same cue is spoken once until reset; a cue blocked by missing bridge is not consumed', async () => {
    resetPracticeAnnouncementCue();
    const { calls, globalObj } = makeBridgeGlobal({ mode: 'ok' });
    const storage = enabled();
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hi', cueId: 'a', storage, globalObj }), true);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hi', cueId: 'a', storage, globalObj }), false);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'yo', cueId: 'b', storage, globalObj }), true);
    resetPracticeAnnouncementCue();
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'yo', cueId: 'b', storage, globalObj }), true);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'zz', cueId: 'c', storage, globalObj: {} }), false);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'zz', cueId: 'c', storage, globalObj }), true);
    await tick();
    assert.deepEqual(
      calls.filter((c) => c[0] === 'speak').map((c) => c[1]),
      ['hi', 'yo', 'yo', 'zz']
    );
  });

  it('focus end with non-finite elapsed falls back to the generic line and speaks', async () => {
    resetPracticeAnnouncementCue();
    const { calls, globalObj } = makeBridgeGlobal({ mode: 'ok' });
    const storage = enabled();
    for (const elapsedSeconds of [NaN, -5, undefined]) {
      assert.equal(maybeSpeakFocusEndAnnouncement({ elapsedSeconds, storage, globalObj }), true);
      await tick();
    }
    const spoken = calls.filter((c) => c[0] === 'speak');
    assert.equal(spoken.length, 3);
    for (const s of spoken) assert.equal(s[2], 'en-US');
  });

  it('corrupt preference storage keeps announcements off', () => {
    resetPracticeAnnouncementCue();
    const { globalObj } = makeBridgeGlobal({ mode: 'ok' });
    for (const raw of ['{bad', 'null', JSON.stringify({ announcementsEnabled: 'true' })]) {
      const storage = memStorage({ [SYSTEM_TTS_PREF_STORAGE_KEY]: raw });
      assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hi', cueId: raw, storage, globalObj }), false);
    }
  });
});

describe('systemTtsPreference edge guards', () => {
  it('defaults off for missing / null storage and corrupt values', () => {
    assert.deepEqual(defaultSystemTtsPref(), { announcementsEnabled: false });
    assert.deepEqual(readSystemTtsPref(null), { announcementsEnabled: false });
    for (const raw of [null, undefined, 'x', 1, [], true]) {
      assert.deepEqual(normalizeSystemTtsPref(raw), { announcementsEnabled: false });
    }
    for (const raw of ['{bad', 'null', '[]', '"true"', 'true', JSON.stringify({ announcementsEnabled: 'true' }), JSON.stringify({ announcementsEnabled: 1 })]) {
      const st = memStorage({ [SYSTEM_TTS_PREF_STORAGE_KEY]: raw });
      assert.equal(isSystemTtsAnnouncementsEnabled(st), false, raw);
    }
    assert.equal(isSystemTtsAnnouncementsEnabled(throwingStorage()), false);
  });

  it('quota / silent no-op / readback failure never report saved', () => {
    assert.deepEqual(setSystemTtsAnnouncementsEnabled(null, true), { announcementsEnabled: true, saved: false });
    assert.equal(setSystemTtsAnnouncementsEnabled(quotaStorage(), true).saved, false);
    assert.equal(setSystemTtsAnnouncementsEnabled({ getItem: () => null, setItem() {} }, true).saved, false);
    assert.equal(
      setSystemTtsAnnouncementsEnabled(
        {
          getItem() {
            throw new Error('rb');
          },
          setItem() {}
        },
        true
      ).saved,
      false
    );
  });

  it('successful writes read back; truthy non-boolean enables, falsy disables', () => {
    const st = memStorage();
    assert.deepEqual(setSystemTtsAnnouncementsEnabled(st, true), { announcementsEnabled: true, saved: true });
    assert.equal(isSystemTtsAnnouncementsEnabled(st), true);
    assert.deepEqual(setSystemTtsAnnouncementsEnabled(st, 0), { announcementsEnabled: false, saved: true });
    assert.equal(isSystemTtsAnnouncementsEnabled(st), false);
  });
});
