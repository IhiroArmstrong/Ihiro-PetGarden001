/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COLD_START_DIRECT_SIT_HINT_KEY,
  COLD_START_DIRECT_SIT_PENDING_KEY,
  COLD_START_GOAL_CHOICES,
  COLD_START_GOAL_D5_CHOICE,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_VERSION,
  COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76,
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_SESSION_KEY,
  buildColdStartGoalPrimaryChoices,
  consumeColdStartDirectSitHint,
  getColdStartGoalSecondaryMenu,
  getColdStartGoalSessionChoice,
  getSeenColdStartGoalOptionsVersion,
  hasSeenColdStartGoalCard,
  isColdStartGoalD5Unlocked,
  markColdStartDirectSitPending,
  markColdStartGoalOptionsVersionSeen,
  markColdStartGoalSeen,
  migrateColdStartGoalOptionsSeen,
  resolveColdStartGoalAction,
  resolveColdStartGoalSecondaryAction,
  setColdStartGoalSessionChoice,
  shouldOfferColdStartGoalCard,
  shouldOfferColdStartGoalOptionsRefresh,
  shouldShowColdStartGoalD5
} from './coldStartGoalGate.js';
import { JOURNEY_LOG_STORAGE_KEY } from './journeyLogGate.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';

function makeStorage(initial = {}) {
  /** @type {Record<string, string>} */
  const map = { ...initial };
  return {
    getItem: (key) => (key in map ? map[key] : null),
    setItem: (key, value) => {
      map[key] = String(value);
    },
    removeItem: (key) => {
      delete map[key];
    }
  };
}

describe('coldStartGoalGate', () => {
  it('options version is bumped to 3 and primary choices order matches Brief v1.2', () => {
    assert.equal(COLD_START_GOAL_OPTIONS_VERSION, 3);
    assert.deepEqual(COLD_START_GOAL_CHOICES, [
      'study-work',
      'breath',
      'mindfulness',
      'confide',
      'browse'
    ]);
  });

  it('seen gate: offer only before mark', () => {
    const storage = makeStorage();
    assert.equal(hasSeenColdStartGoalCard(storage), false);
    assert.equal(shouldOfferColdStartGoalCard(storage), true);
    markColdStartGoalSeen(storage);
    assert.equal(storage.getItem(COLD_START_GOAL_SEEN_KEY), '1');
    assert.equal(
      storage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY),
      String(COLD_START_GOAL_OPTIONS_VERSION)
    );
    assert.equal(hasSeenColdStartGoalCard(storage), true);
    assert.equal(shouldOfferColdStartGoalCard(storage), false);
  });

  it('session choice stays in sessionStorage only (supports D1–D5 and clears legacy)', () => {
    const session = makeStorage();
    setColdStartGoalSessionChoice(session, 'confide');
    assert.equal(getColdStartGoalSessionChoice(session), 'confide');
    assert.equal(session.getItem(COLD_START_GOAL_SESSION_KEY), 'confide');
    setColdStartGoalSessionChoice(session, COLD_START_GOAL_D5_CHOICE);
    assert.equal(getColdStartGoalSessionChoice(session), COLD_START_GOAL_D5_CHOICE);
    setColdStartGoalSessionChoice(session, 'bogus');
    assert.equal(getColdStartGoalSessionChoice(session), COLD_START_GOAL_D5_CHOICE);
    session.setItem(COLD_START_GOAL_SESSION_KEY, 'focus');
    assert.equal(getColdStartGoalSessionChoice(session), null);
    assert.equal(session.getItem(COLD_START_GOAL_SESSION_KEY), null);
    session.setItem(COLD_START_GOAL_SESSION_KEY, 'calm');
    assert.equal(getColdStartGoalSessionChoice(session), null);
  });

  it('options refresh: migrate legacy seen without options key', () => {
    const storage = makeStorage();
    storage.setItem(COLD_START_GOAL_SEEN_KEY, '1');
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(storage), true);
    migrateColdStartGoalOptionsSeen(storage);
    assert.equal(
      getSeenColdStartGoalOptionsVersion(storage),
      COLD_START_GOAL_OPTIONS_VERSION_BEFORE_T76
    );
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(storage), true);
  });

  it('options refresh: v2 user sees refresh banner until marked v3', () => {
    const storage = makeStorage({
      [COLD_START_GOAL_SEEN_KEY]: '1',
      [COLD_START_GOAL_OPTIONS_SEEN_KEY]: '2'
    });
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(storage), true);
    markColdStartGoalOptionsVersionSeen(storage);
    assert.equal(getSeenColdStartGoalOptionsVersion(storage), 3);
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(storage), false);
  });

  it('options refresh: first-run unseen card never offers', () => {
    const storage = makeStorage();
    assert.equal(shouldOfferColdStartGoalOptionsRefresh(storage), false);
  });

  it('D5 threshold uses strict OR semantics (>=3 practices OR >=3 practice days)', () => {
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 0, distinctPracticeDays: 0 }), false);
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 2, distinctPracticeDays: 2 }), false);
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 3, distinctPracticeDays: 0 }), true);
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 0, distinctPracticeDays: 3 }), true);
    assert.equal(isColdStartGoalD5Unlocked({ completedPracticeCount: 3, distinctPracticeDays: 3 }), true);

    const newStorage = makeStorage();
    assert.equal(shouldShowColdStartGoalD5(newStorage), false);

    const threePracticesStorage = makeStorage({
      [JOURNEY_LOG_STORAGE_KEY]: JSON.stringify({
        entries: [
          { at: '2026-12-18T10:00:00.000Z', minutes: 10, arrive: false, reflect: false },
          { at: '2026-12-18T12:00:00.000Z', minutes: 10, arrive: false, reflect: false },
          { at: '2026-12-18T14:00:00.000Z', minutes: 10, arrive: false, reflect: false }
        ]
      })
    });
    assert.equal(shouldShowColdStartGoalD5(threePracticesStorage), true);

    const threeDaysStorage = makeStorage({
      [PRACTICE_DAYS_STORAGE_KEY]: JSON.stringify({
        days: [
          { date: '2026-12-16', totalMinutes: 5 },
          { date: '2026-12-17', totalMinutes: 5 },
          { date: '2026-12-18', totalMinutes: 5 }
        ]
      })
    });
    assert.equal(shouldShowColdStartGoalD5(threeDaysStorage), true);
  });

  it('primary choices: Electron 5 vs 6 items with D5; Web hides entire D4', () => {
    assert.deepEqual(
      buildColdStartGoalPrimaryChoices({ isElectron: true, d5Unlocked: false }),
      ['study-work', 'breath', 'mindfulness', 'confide', 'browse']
    );
    assert.deepEqual(
      buildColdStartGoalPrimaryChoices({ isElectron: true, d5Unlocked: true }),
      ['study-work', 'breath', 'mindfulness', 'confide', 'browse', COLD_START_GOAL_D5_CHOICE]
    );
    assert.deepEqual(
      buildColdStartGoalPrimaryChoices({ isElectron: false, d5Unlocked: false }),
      ['study-work', 'breath', 'mindfulness', 'browse']
    );
    assert.deepEqual(
      buildColdStartGoalPrimaryChoices({ isElectron: false, d5Unlocked: true }),
      ['study-work', 'breath', 'mindfulness', 'browse', COLD_START_GOAL_D5_CHOICE]
    );
  });

  it('resolveColdStartGoalAction opens level-2 submenu for D1–D5 and browse directly', () => {
    assert.deepEqual(resolveColdStartGoalAction('study-work'), {
      type: 'submenu',
      direction: 'study-work'
    });
    assert.deepEqual(resolveColdStartGoalAction('breath'), {
      type: 'submenu',
      direction: 'breath'
    });
    assert.deepEqual(resolveColdStartGoalAction('mindfulness'), {
      type: 'submenu',
      direction: 'mindfulness'
    });
    assert.deepEqual(resolveColdStartGoalAction('confide'), {
      type: 'submenu',
      direction: 'confide'
    });
    assert.deepEqual(resolveColdStartGoalAction(COLD_START_GOAL_D5_CHOICE), {
      type: 'submenu',
      direction: COLD_START_GOAL_D5_CHOICE
    });
    assert.deepEqual(resolveColdStartGoalAction('browse'), { type: 'browse' });
    assert.equal(resolveColdStartGoalAction('focus'), null);
    assert.equal(resolveColdStartGoalAction('calm'), null);
    assert.equal(resolveColdStartGoalAction('nope'), null);
  });

  it('secondary menus enforce layout tiers and Electron-only boundaries', () => {
    const d1Electron = getColdStartGoalSecondaryMenu('study-work', { isElectron: true });
    assert.equal(d1Electron?.layout, 'primary-plus-secondary');
    assert.equal(d1Electron?.items.length, 4);
    assert.equal(d1Electron?.items[0].id, 'd1-full-sit');
    assert.equal(d1Electron?.items[0].primary, true);
    assert.deepEqual(d1Electron?.items[0].action, { type: 'companion-mode' });
    assert.deepEqual(d1Electron?.items[1].action, {
      type: 'direct-sit',
      mode: 'acrossTools',
      minutes: 25
    });
    assert.deepEqual(d1Electron?.items[2].action, { type: 'focus-space-preferences' });
    assert.equal(d1Electron?.items[3].electronOnly, true);

    const d1Web = getColdStartGoalSecondaryMenu('study-work', { isElectron: false });
    assert.equal(d1Web?.items.length, 3);

    const d2 = getColdStartGoalSecondaryMenu('breath', { isElectron: true });
    assert.equal(d2?.layout, 'equal');
    assert.equal(d2?.items.length, 5);
    assert.ok(d2?.items.every((item) => item.primary === false));
    assert.deepEqual(d2?.items[0].action, { type: 'micro-ritual', minutes: 1 });
    assert.deepEqual(d2?.items[1].action, { type: 'ground-exercise' });

    const d3 = getColdStartGoalSecondaryMenu('mindfulness', { isElectron: true });
    assert.equal(d3?.layout, 'equal');
    assert.equal(d3?.items.length, 5);
    assert.ok(d3?.items.every((item) => item.primary === false));
    assert.deepEqual(d3?.items[4].action, { type: 'zen-gifts' });

    const d4Electron = getColdStartGoalSecondaryMenu('confide', { isElectron: true });
    assert.equal(d4Electron?.layout, 'primary-plus-secondary');
    assert.equal(d4Electron?.items.length, 5);
    assert.equal(d4Electron?.items[0].primary, true);
    assert.deepEqual(d4Electron?.items[0].action, { type: 'confide' });
    assert.deepEqual(d4Electron?.items[2].action, { type: 'yin-memory' });
    assert.equal(getColdStartGoalSecondaryMenu('confide', { isElectron: false }), null);
    assert.equal(resolveColdStartGoalSecondaryAction('d4-thought-drop', { isElectron: false }), null);
    assert.equal(resolveColdStartGoalSecondaryAction('d4-yin-memory', { isElectron: false }), null);

    const d5 = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron: true });
    assert.equal(d5?.layout, 'equal');
    assert.equal(d5?.items.length, 4);
    assert.ok(d5?.items.every((item) => item.primary === false));
  });

  it('direct-sit hint is once per install', () => {
    const local = makeStorage();
    const session = makeStorage();
    assert.equal(consumeColdStartDirectSitHint(local, session), false);
    markColdStartDirectSitPending(session);
    assert.equal(consumeColdStartDirectSitHint(local, session), true);
    assert.equal(local.getItem(COLD_START_DIRECT_SIT_HINT_KEY), '1');
    markColdStartDirectSitPending(session);
    assert.equal(consumeColdStartDirectSitHint(local, session), false);
    assert.equal(session.getItem(COLD_START_DIRECT_SIT_PENDING_KEY), null);
  });

  it('null storage is safe', () => {
    assert.equal(hasSeenColdStartGoalCard(null), false);
    assert.equal(shouldOfferColdStartGoalCard(null), true);
    assert.equal(shouldShowColdStartGoalD5(null), false);
    markColdStartGoalSeen(null);
    assert.equal(getColdStartGoalSessionChoice(null), null);
    setColdStartGoalSessionChoice(null, 'mindfulness');
  });
});

describe('cold-start goal choice localStorage persistence', () => {
  const K = COLD_START_GOAL_SESSION_KEY;

  function throwingStorage() {
    const boom = () => {
      throw new Error('storage blocked');
    };
    return { getItem: boom, setItem: boom, removeItem: boom };
  }

  it('persists across a simulated new session (local kept, session cleared)', () => {
    const local = makeStorage();
    const session = makeStorage();
    setColdStartGoalSessionChoice(session, 'mindfulness', local);
    assert.equal(session.getItem(K), 'mindfulness');
    assert.equal(local.getItem(K), 'mindfulness');

    const freshSession = makeStorage();
    assert.equal(getColdStartGoalSessionChoice(freshSession, local), 'mindfulness');
  });

  it('migrates a legacy session-only value into localStorage when local is absent', () => {
    const local = makeStorage();
    const session = makeStorage({ [K]: 'breath' });
    assert.equal(getColdStartGoalSessionChoice(session, local), 'breath');
    assert.equal(local.getItem(K), 'breath');
    // survives the next session
    assert.equal(getColdStartGoalSessionChoice(makeStorage(), local), 'breath');
  });

  it('does not overwrite an existing local value with a stale session value', () => {
    const local = makeStorage({ [K]: 'confide' });
    const session = makeStorage({ [K]: 'browse' });
    assert.equal(getColdStartGoalSessionChoice(session, local), 'confide');
    assert.equal(local.getItem(K), 'confide');
  });

  it('invalid or corrupt stored values fall back safely', () => {
    // corrupt local, valid session -> migrate session over corrupt local
    const local = makeStorage({ [K]: '{not-a-choice' });
    const session = makeStorage({ [K]: 'study-work' });
    assert.equal(getColdStartGoalSessionChoice(session, local), 'study-work');
    assert.equal(local.getItem(K), 'study-work');

    // corrupt local, no session -> null and corrupt value dropped
    const local2 = makeStorage({ [K]: '42' });
    assert.equal(getColdStartGoalSessionChoice(makeStorage(), local2), null);
    assert.equal(local2.getItem(K), null);

    // legacy local value, legacy session value -> null
    const local3 = makeStorage({ [K]: 'focus' });
    const session3 = makeStorage({ [K]: 'calm' });
    assert.equal(getColdStartGoalSessionChoice(session3, local3), null);

    // invalid write never overwrites a stored choice
    const local4 = makeStorage({ [K]: 'breath' });
    setColdStartGoalSessionChoice(makeStorage(), 'bogus', local4);
    assert.equal(local4.getItem(K), 'breath');
  });

  it('storage exceptions do not throw', () => {
    const bad = throwingStorage();
    assert.doesNotThrow(() => setColdStartGoalSessionChoice(bad, 'breath', bad));
    assert.equal(getColdStartGoalSessionChoice(bad, bad), null);
    assert.equal(getColdStartGoalSessionChoice(null, bad), null);
    assert.equal(getColdStartGoalSessionChoice(undefined, undefined), null);

    // local blocked but session holds a valid choice: still readable this tab
    const session = makeStorage({ [K]: 'breath' });
    assert.equal(getColdStartGoalSessionChoice(session, bad), 'breath');

    // session blocked but local persisted: persisted choice still readable
    const local = makeStorage({ [K]: 'confide' });
    assert.equal(getColdStartGoalSessionChoice(bad, local), 'confide');

    // session write blocked, local write works
    const local2 = makeStorage();
    setColdStartGoalSessionChoice(bad, 'browse', local2);
    assert.equal(local2.getItem(K), 'browse');
  });

  it('legacy two-argument call shape stays session-only', () => {
    const session = makeStorage();
    setColdStartGoalSessionChoice(session, 'breath');
    assert.equal(getColdStartGoalSessionChoice(session), 'breath');
  });

  it('cold-start reset local keys include the persisted choice', async () => {
    const { COLD_START_GOAL_RESET_LOCAL_KEYS } = await import('./coldStartGoalGate.js');
    assert.ok(COLD_START_GOAL_RESET_LOCAL_KEYS.includes(K));
  });
});
