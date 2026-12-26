/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  readYinTransparencyModel,
  emptyYinTransparencyModel,
  setYinTransparencyCompanionStyle,
  restoreYinTransparencyCompanionStyle,
  resetYinTransparencyOrientation,
  restoreYinTransparencyOrientation,
  resetYinTransparencyAdaptation,
  restoreYinTransparencyAdaptation
} from './yinTransparencyModel.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    writes: 0,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      this.writes += 1;
      map.set(key, String(value));
    },
    removeItem(key) {
      this.writes += 1;
      map.delete(key);
    },
    snapshot() {
      return JSON.stringify([...map.entries()].sort());
    }
  };
}

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    }
  };
}

const populated = () =>
  memStorage({
    'focus-tiger.growth-state.v1': JSON.stringify({
      v: 1,
      goalsConsentAt: 1700000000000,
      goals: [
        { id: 'g1', text: 'sit quietly', status: 'active', createdAt: 1 },
        { id: 'g2', text: 'breathe', status: 'done', createdAt: 2 }
      ],
      derivedSuppress: { adaptation: false }
    }),
    'focus-tiger.lotus-pond.v1': JSON.stringify({
      lifetimeMinutes: 120,
      scoreEligibleLifetimeMinutes: 90
    }),
    'focus-tiger.practice-days.v1': JSON.stringify({
      days: ['2026-12-20', '2026-12-21', '2026-12-22']
    }),
    'focus-tiger.growth-journey-focus-stage.v1': JSON.stringify({
      focusStage: 'practice',
      reflection: 'private reflection text'
    }),
    'focus-tiger.cold-start-goal-choice.v1': 'breath',
    'focus-tiger.stable-prefs.v1': JSON.stringify({
      focusMinutes: { kind: 'fixed', minutes: 25, lastUsedAt: Date.now() }
    }),
    'focus-tiger.ype-companion-style.v1': 'warm',
    'focus-tiger.yin-adaptation.v1': JSON.stringify({
      enabled: true,
      kindState: { away: { consecutiveDismissed: 3, consecutiveIgnored: 0, pausedUntil: 99 } },
      suspendedRules: {},
      hiddenLines: {}
    }),
    'focus-tiger.adaptive-next-practice.v1': JSON.stringify({
      lastOfferId: 'quiet-sit',
      lastOfferTs: 5
    })
  });

describe('yinTransparencyModel read', () => {
  it('returns safe empty defaults for empty storage', () => {
    const model = readYinTransparencyModel({ storage: memStorage(), sessionStorage: memStorage() });
    const empty = emptyYinTransparencyModel();
    assert.deepEqual({ ...model, adaptation: null }, { ...empty, adaptation: null });
    assert.equal(model.hasRememberedRhythm, false);
    assert.equal(model.companionStyle, 'default');
  });

  it('aggregates every local source without exposing free text', () => {
    const storage = memStorage({
      ...Object.fromEntries(populated().map.entries())
    });
    const model = readYinTransparencyModel({ storage, sessionStorage: memStorage() });
    assert.equal(model.goals.consented, true);
    assert.equal(model.goals.count, 2);
    assert.equal(model.goals.activeCount, 1);
    assert.equal(model.goals.doneCount, 1);
    assert.equal(model.journey.eligibleMinutes, 90);
    assert.equal(model.journey.lifetimeMinutes, 120);
    assert.equal(model.practiceExperience.practicedDateCount, 3);
    assert.equal(model.yourFocusStageId, 'practice');
    assert.deepEqual(model.orientation, { id: 'breath', source: 'local' });
    assert.equal(model.stablePrefs.focusMinutes, 25);
    assert.equal(model.companionStyle, 'warm');
    assert.equal(model.adaptation.present, true);
    assert.equal(model.adaptation.pausedKindCount, 1);
    assert.equal(model.hasRememberedRhythm, true);
    const json = JSON.stringify(model);
    assert.equal(json.includes('sit quietly'), false);
    assert.equal(json.includes('private reflection text'), false);
  });

  it('falls back to a session-only orientation without migrating it', () => {
    const storage = memStorage();
    const sessionStorage = memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'confide' });
    const model = readYinTransparencyModel({ storage, sessionStorage });
    assert.deepEqual(model.orientation, { id: 'confide', source: 'session' });
    assert.equal(storage.getItem('focus-tiger.cold-start-goal-choice.v1'), null);
  });

  it('handles corrupt and throwing storage without throwing', () => {
    const corrupt = memStorage({
      'focus-tiger.growth-state.v1': '{bad',
      'focus-tiger.lotus-pond.v1': 'nope',
      'focus-tiger.growth-journey-focus-stage.v1': '{bad',
      'focus-tiger.cold-start-goal-choice.v1': 'focus',
      'focus-tiger.stable-prefs.v1': '[]bad',
      'focus-tiger.ype-companion-style.v1': 'loud',
      'focus-tiger.yin-adaptation.v1': 'x',
      'focus-tiger.adaptive-next-practice.v1': '{'
    });
    const model = readYinTransparencyModel({ storage: corrupt, sessionStorage: corrupt });
    assert.equal(model.goals.count, 0);
    assert.equal(model.yourFocusStageId, null);
    assert.equal(model.orientation.id, null);
    assert.equal(model.companionStyle, 'default');
    const thrown = readYinTransparencyModel({
      storage: throwingStorage(),
      sessionStorage: throwingStorage()
    });
    assert.equal(thrown.hasRememberedRhythm, false);
    const nulled = readYinTransparencyModel({ storage: null, sessionStorage: null });
    assert.equal(nulled.companionStyle, 'default');
  });

  it('does not fall back to global localStorage when storage is explicitly null', () => {
    const prev = globalThis.localStorage;
    const global = memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'breath' });
    globalThis.localStorage = global;
    try {
      const model = readYinTransparencyModel({ storage: null, sessionStorage: null });
      assert.equal(model.orientation.id, null);
      const fromGlobal = readYinTransparencyModel({ sessionStorage: null });
      assert.equal(fromGlobal.orientation.id, 'breath');
    } finally {
      if (prev === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prev;
    }
  });

  it('is strictly read-only, including legacy values that readers would migrate', () => {
    const storage = populated();
    storage.map.set('focus-tiger.cold-start-goal-choice.v1', 'calm');
    storage.map.delete('focus-tiger.growth-journey-focus-stage.v1');
    const sessionStorage = memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'focus' });
    const before = storage.snapshot();
    const beforeSession = sessionStorage.snapshot();
    readYinTransparencyModel({ storage, sessionStorage });
    assert.equal(storage.snapshot(), before);
    assert.equal(sessionStorage.snapshot(), beforeSession);
    assert.equal(storage.writes, 0);
    assert.equal(sessionStorage.writes, 0);
  });
});

describe('yinTransparencyModel tuning actions', () => {
  it('switches companion style and rolls back exactly', () => {
    const storage = memStorage();
    const result = setYinTransparencyCompanionStyle(storage, 'quiet');
    assert.equal(result.ok, true);
    assert.equal(result.previousStyle, 'default');
    assert.equal(storage.getItem('focus-tiger.ype-companion-style.v1'), 'quiet');
    assert.equal(
      readYinTransparencyModel({ storage, sessionStorage: null }).companionStyle,
      'quiet'
    );
    assert.equal(restoreYinTransparencyCompanionStyle(storage, result.previous), true);
    assert.equal(storage.getItem('focus-tiger.ype-companion-style.v1'), null);

    const bad = setYinTransparencyCompanionStyle(storage, 'loud');
    assert.equal(bad.ok, false);
    assert.equal(storage.getItem('focus-tiger.ype-companion-style.v1'), null);
    assert.equal(setYinTransparencyCompanionStyle(null, 'warm').ok, false);
  });

  it('clears orientation from local and session and restores it', () => {
    const storage = memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'mindfulness' });
    const sessionStorage = memStorage({ 'focus-tiger.cold-start-goal-choice.v1': 'mindfulness' });
    const result = resetYinTransparencyOrientation({ storage, sessionStorage });
    assert.equal(result.ok, true);
    assert.equal(result.changed, true);
    assert.equal(storage.getItem('focus-tiger.cold-start-goal-choice.v1'), null);
    assert.equal(sessionStorage.getItem('focus-tiger.cold-start-goal-choice.v1'), null);
    assert.equal(restoreYinTransparencyOrientation({ storage, sessionStorage }, result.token), true);
    assert.equal(storage.getItem('focus-tiger.cold-start-goal-choice.v1'), 'mindfulness');
    assert.equal(sessionStorage.getItem('focus-tiger.cold-start-goal-choice.v1'), 'mindfulness');
  });

  it('resets adaptation preferences and restores the snapshot', () => {
    const storage = populated();
    const before = storage.snapshot();
    const result = resetYinTransparencyAdaptation(storage);
    assert.equal(result.ok, true);
    assert.equal(result.changed, true);
    assert.equal(storage.getItem('focus-tiger.yin-adaptation.v1'), null);
    assert.equal(storage.getItem('focus-tiger.adaptive-next-practice.v1'), null);
    assert.equal(storage.getItem('focus-tiger.stable-prefs.v1'), null);
    // unrelated keys untouched
    assert.equal(storage.getItem('focus-tiger.cold-start-goal-choice.v1'), 'breath');
    assert.equal(restoreYinTransparencyAdaptation(storage, result.token), true);
    assert.equal(storage.snapshot(), before);
    assert.equal(resetYinTransparencyAdaptation(null).changed, false);
  });
});
