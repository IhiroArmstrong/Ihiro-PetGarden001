/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-K regression: storage quota / blocked storage / silent write failure
// boundaries for Sanctuary, seasonal whisper, system-maint seen, stable prefs,
// scene animation dispatcher, system TTS and T54 research consent.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  markSeasonalWhisperShown,
  shouldShowSeasonalWhisper
} from './seasonal/seasonalWhisperGate.js';
import {
  readLastSeenSystemMaintId,
  writeLastSeenSystemMaintId
} from './systemMaint/systemMaintSeen.js';
import {
  clearSanctuaryEntitlement,
  confirmSanctuaryReturnQuery,
  isSanctuaryUnlocked,
  markSanctuaryFromPayment,
  shouldStartSanctuaryLifetimeCheckout
} from './sanctuaryEntitlementGate.js';
import { shouldShowSanctuaryEnsoMark } from './sanctuaryEnsoMark.js';
import {
  isCoolingDown,
  markCooldown,
  readDailySceneAnimState,
  resolveSceneAnimation,
  writeDailySceneAnimState
} from './sceneAnimationDispatcher.js';
import {
  maybeSpeakFocusEndAnnouncement,
  maybeSpeakPracticeAnnouncement
} from './systemTtsAnnouncements.js';
import {
  SYSTEM_TTS_PREF_STORAGE_KEY,
  setSystemTtsAnnouncementsEnabled
} from './systemTtsPreference.js';
import {
  clearStablePrefsState,
  readStablePrefsState,
  rejectStableFocusNotQuite,
  setFocusStableAwaitingVoteFromChip,
  writeStablePrefsState
} from './stablePrefsStore.js';
import {
  notePracticeConfigManualChange,
  onPracticeConfigSessionBegin,
  readStablePracticeConfigDim
} from './stablePracticeConfigPrefs.js';
import { buildPracticeConfigSignature } from './practiceConfigSignature.js';
import {
  appendT54TimedFocusLog,
  hasT54ResearchConsent,
  setT54ResearchConsent,
  T54_LOG_SOURCE
} from './t54ResearchLedger.js';

/** Storage whose writes throw, silently no-op, or work. */
function makeStorage({ mode = 'ok' } = {}) {
  const map = new Map();
  return {
    map,
    mode,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (this.mode === 'throw') throw new DOMException('quota', 'QuotaExceededError');
      if (this.mode === 'silent') return;
      map.set(k, String(v));
    },
    removeItem(k) {
      if (this.mode === 'throw') throw new DOMException('quota', 'QuotaExceededError');
      map.delete(k);
    }
  };
}

function withBlockedLocalStorage(fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('denied', 'SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
}

for (const mode of ['throw', 'silent']) {
  test('seasonal whisper stays marked shown in-session when write fails (' + mode + ')', () => {
    const s = makeStorage({ mode });
    assert.equal(shouldShowSeasonalWhisper(s, 'winter', '2026-12-18'), true);
    markSeasonalWhisperShown(s, 'winter', '2026-12-18');
    assert.equal(shouldShowSeasonalWhisper(s, 'winter', '2026-12-18'), false);
  });

  test('system maint last-seen id survives failed write (' + mode + ')', () => {
    const s = makeStorage({ mode });
    writeLastSeenSystemMaintId(s, 'note-2');
    assert.equal(readLastSeenSystemMaintId(s), 'note-2');
  });

  test('sanctuary payment unlock survives failed write, clear stays cleared (' + mode + ')', () => {
    const s = makeStorage({ mode });
    markSanctuaryFromPayment(s);
    assert.equal(isSanctuaryUnlocked({ storage: s }), true);
    clearSanctuaryEntitlement(s);
    assert.equal(isSanctuaryUnlocked({ storage: s }), false);
  });

  test('scene anim cooldown and daily welcome quota survive failed write (' + mode + ')', () => {
    const s = makeStorage({ mode });
    markCooldown(s, 'curiosity', 1000);
    assert.equal(isCoolingDown(s, 'curiosity', 2000), true);
    const today = readDailySceneAnimState(s).dateKey;
    writeDailySceneAnimState(s, { dateKey: today, welcome: true });
    assert.equal(readDailySceneAnimState(s).welcome, true);
  });

  test('stable prefs keep unpersisted state; failed clear stays cleared (' + mode + ')', () => {
    const s = makeStorage({ mode });
    setFocusStableAwaitingVoteFromChip(true, s);
    assert.equal(readStablePrefsState(s).focusAwaitingVote, true);
    rejectStableFocusNotQuite(s, 1_000_000);
    assert.ok(readStablePrefsState(s).focusSuppressUntil > 1_000_000);
    clearStablePrefsState(s);
    assert.equal(readStablePrefsState(s).focusSuppressUntil, 0);
  });

  test('t54 consent grant and revoke survive failed write (' + mode + ')', () => {
    const s = makeStorage({ mode });
    setT54ResearchConsent(s, true);
    assert.equal(hasT54ResearchConsent(s), true);
    setT54ResearchConsent(s, false);
    assert.equal(hasT54ResearchConsent(s), false);
  });
}

test('unpersisted fallback yields to an external storage change', () => {
  const s = makeStorage({ mode: 'throw' });
  setFocusStableAwaitingVoteFromChip(true, s);
  assert.equal(readStablePrefsState(s).focusAwaitingVote, true);
  s.map.set('focus-tiger.stable-prefs.v1', JSON.stringify({ focusAwaitingVote: false }));
  assert.equal(readStablePrefsState(s).focusAwaitingVote, false);
});

test('successful later write clears the fallback', () => {
  const s = makeStorage({ mode: 'throw' });
  writeLastSeenSystemMaintId(s, 'note-1');
  s.mode = 'ok';
  writeLastSeenSystemMaintId(s, 'note-2');
  assert.equal(readLastSeenSystemMaintId(s), 'note-2');
  s.map.set('focus-tiger.system-maint-seen.v1', JSON.stringify({ lastNoteId: 'note-9' }));
  assert.equal(readLastSeenSystemMaintId(s), 'note-9');
});

test('stable prefs normal write path unchanged', () => {
  const s = makeStorage();
  assert.equal(writeStablePrefsState({ ...readStablePrefsState(s), focusAwaitingVote: true }, s), true);
  assert.equal(readStablePrefsState(s).focusAwaitingVote, true);
});

test('system TTS pref reports saved:false on silent write failure', () => {
  const ok = makeStorage();
  assert.equal(setSystemTtsAnnouncementsEnabled(ok, true).saved, true);
  assert.equal(ok.getItem(SYSTEM_TTS_PREF_STORAGE_KEY) !== null, true);
  const silent = makeStorage({ mode: 'silent' });
  assert.equal(setSystemTtsAnnouncementsEnabled(silent, true).saved, false);
  const thrown = makeStorage({ mode: 'throw' });
  assert.equal(setSystemTtsAnnouncementsEnabled(thrown, true).saved, false);
});

test('default localStorage access does not throw SecurityError when storage is blocked', async () => {
  await withBlockedLocalStorage(async () => {
    assert.equal(shouldShowSanctuaryEnsoMark(), false);
    assert.equal(isSanctuaryUnlocked(), false);
    assert.equal(shouldStartSanctuaryLifetimeCheckout(), true);
    assert.equal(maybeSpeakPracticeAnnouncement({ text: 'hello' }), false);
    assert.equal(maybeSpeakFocusEndAnnouncement({}), false);
    const d = resolveSceneAnimation({ event: 'welcome_app', sessionState: 'IDLE' });
    assert.equal(typeof d.play, 'boolean');
    const r = await confirmSanctuaryReturnQuery({
      getSearch: () => '?sanctuary_session=cs_test',
      replaceUrl: () => {},
      postJson: async () => ({ unlocked: true })
    });
    assert.equal(r.outcome, 'success');
  });
});

test('practice config promotes only when the current signature won the window', () => {
  const s = makeStorage();
  const recipeA = { soundId: 'wave11k-a' };
  const recipeB = { soundId: 'wave11k-b' };
  const sigA = buildPracticeConfigSignature(recipeA).signature;
  const state = readStablePrefsState(s);
  state.practiceVoteWindow = [
    { signature: sigA, templateId: null, at: 1 },
    { signature: sigA, templateId: null, at: 2 },
    { signature: sigA, templateId: null, at: 3 }
  ];
  writeStablePrefsState(state, s);

  notePracticeConfigManualChange(s);
  const other = onPracticeConfigSessionBegin({ recipe: recipeB, storage: s, at: 4 });
  assert.equal(other.promoted, false);
  assert.equal(readStablePracticeConfigDim(s, 5), null);

  for (const at of [6, 7, 8]) {
    notePracticeConfigManualChange(s);
    onPracticeConfigSessionBegin({ recipe: recipeB, storage: s, at });
  }
  assert.equal(readStablePracticeConfigDim(s, 9)?.signature, buildPracticeConfigSignature(recipeB).signature);
});

test('t54 log skips out-of-range startedAt instead of throwing', () => {
  const s = makeStorage();
  assert.equal(
    appendT54TimedFocusLog({
      storage: s,
      source: T54_LOG_SOURCE.SELF_OPEN,
      startedAtMs: 1e20,
      actualMinutes: 1
    }),
    null
  );
});
