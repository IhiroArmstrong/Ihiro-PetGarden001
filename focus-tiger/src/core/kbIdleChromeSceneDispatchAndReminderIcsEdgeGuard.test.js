/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave F edge guards: KB live-entry registry, idle chrome orchestration,
 * scene animation dispatcher, beside-seat snapshots, reminder preference,
 * ICS reminder export. Pure Node, offline, no DOM.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  KB_LIVE_ENTRY_ROWS,
  listKbLiveArchiveSealEntryRows,
  listKbLiveRitualEntryRows,
  listAllKbLiveEntryRows,
  listKbLiveMenuProxyRows
} from './kbLiveEntryRegistry.js';
import {
  SECONDARY_PROXY_DISPATCH,
  secondaryProxyForHintId,
  resolveSecondaryChromeDispatch,
  resolveHandlerStrictEnv,
  invokeHandler,
  ritualMenuLockAccessibleName,
  decorateSecondaryLockButton,
  dispatchSecondaryChromeProxy,
  syncSecondaryMenuHintDot,
  resolveIdleChromeStage,
  shouldKeepQuickStartOnly,
  resolveShellChromeProjection,
  resolveIdleChromeStageForShellFlags,
  resolveRoleVisibility,
  listSecondaryChromeEntries,
  listPreferencesGroupProxies
} from './idleChromeOrchestration.js';
import {
  SCENE_ANIM_EVENTS,
  SCENE_ANIM_COOLDOWN_STORAGE_KEY,
  SCENE_ANIM_DAILY_STORAGE_KEY,
  LIFE_COOLDOWN_MS,
  pickWeighted,
  emotionKeyForHonestyDuration,
  canPlaySceneAnimGate,
  resolveSceneAnimation,
  readCooldownMap,
  isCoolingDown,
  markCooldown,
  normalizeDailySceneAnimState,
  readDailySceneAnimState
} from './sceneAnimationDispatcher.js';
import {
  BESIDE_SNAPSHOT_STORAGE_KEY,
  BESIDE_UNUSED_QUOTA,
  normalizeBesideCode,
  readBesideSeatQueryFlag,
  readBesideJoinQueryCode,
  isBesideSeatClientEnabled,
  readBesideSnapshot,
  writeBesideSnapshot,
  besideSeatFigures,
  noteBesideSelfSeated,
  issueBesideSeat,
  revokeBesideSeat,
  joinBesideSeat
} from './focusCircleBeside.js';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  writeFocusCircleMembership
} from './focusCircleMembership.js';
import {
  REMINDER_PREFERENCE_STORAGE_KEY,
  normalizeReminderPreference,
  getReminderPreference,
  setReminderPreference,
  isAtOrPastReminderTime,
  resolveReminderPreferencePanelNotes,
  evaluateInAppReminderBanner,
  isInAppReminderBannerPaintedVisible,
  isPracticeStudyFirstSitInviteCoveringReminder,
  shouldNoteInAppReminderBannerDisplayed
} from './reminderPreference.js';
import {
  ICS_REMINDER_SEQUENCE_STORAGE_KEY,
  resolveIcsSitMinutes,
  buildIcsReminderEventUrl,
  buildIcsReminderUid,
  peekIcsReminderSequence,
  bumpIcsReminderSequence,
  escapeIcsText,
  foldIcsLine,
  resolveIcsDtstart,
  buildIcsRrule,
  buildReminderIcs
} from './icsReminderExport.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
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

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {
      throw new Error('blocked');
    }
  };
}

const PROTO_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty'];

// ---------------------------------------------------------------- KB registry

test('kb registry: static rows are deeply frozen and ids are unique', () => {
  assert.ok(Object.isFrozen(KB_LIVE_ENTRY_ROWS));
  for (const row of KB_LIVE_ENTRY_ROWS) {
    assert.ok(Object.isFrozen(row), row.id);
    assert.ok(Object.isFrozen(row.labelKeys), row.id);
    assert.ok(Object.isFrozen(row.codeAnchors), row.id);
  }
  const all = listAllKbLiveEntryRows();
  assert.ok(Object.isFrozen(all));
  const ids = all.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(all.length >= KB_LIVE_ENTRY_ROWS.length);
});

test('kb registry: mutating a returned row throws and does not change the registry', () => {
  const before = KB_LIVE_ENTRY_ROWS[0].id;
  assert.throws(() => {
    KB_LIVE_ENTRY_ROWS[0].id = 'mutated';
  }, TypeError);
  assert.throws(() => {
    KB_LIVE_ENTRY_ROWS.push({});
  }, TypeError);
  assert.equal(KB_LIVE_ENTRY_ROWS[0].id, before);
});

test('kb registry: derived archive / ritual rows are frozen with catalog ids', () => {
  for (const row of [...listKbLiveArchiveSealEntryRows(), ...listKbLiveRitualEntryRows()]) {
    assert.ok(Object.isFrozen(row), row.id);
    assert.ok(Object.isFrozen(row.catalogKbIds), row.id);
    assert.equal(typeof row.catalogKbIds[0], 'string', row.id);
    assert.match(row.catalogKbIds[0], /^KB-FUNC-\d{4}$/, row.id);
    assert.equal(typeof row.proxy, 'string', row.id);
  }
});

test('kb registry: menu proxy rows are only menu/ritual surfaces and repeatable', () => {
  const a = listKbLiveMenuProxyRows();
  const b = listKbLiveMenuProxyRows();
  assert.ok(a.every((r) => r.surface === 'menu' || r.surface === 'ritual'));
  assert.deepEqual(a.map((r) => r.id), b.map((r) => r.id));
  const allIds = new Set(listAllKbLiveEntryRows().map((r) => r.id));
  assert.ok(a.every((r) => allIds.has(r.id)));
});

test('kb registry: list results are fresh arrays (caller mutation cannot leak)', () => {
  const rows = listKbLiveMenuProxyRows();
  const n = rows.length;
  rows.length = 0;
  assert.equal(listKbLiveMenuProxyRows().length, n);
});

// ------------------------------------------------------ idle chrome orchestration

test('idle chrome: prototype / unknown / non-string proxies resolve to null', () => {
  for (const key of [...PROTO_KEYS, 'valueOf', '', 'not-a-proxy']) {
    assert.equal(resolveSecondaryChromeDispatch(key), null, key);
  }
  for (const bad of [null, undefined, 42, {}, []]) {
    assert.equal(resolveSecondaryChromeDispatch(bad), null);
  }
  assert.equal(({}).polluted, undefined);
});

test('idle chrome: static dispatch specs are frozen and normalized', () => {
  assert.ok(Object.isFrozen(SECONDARY_PROXY_DISPATCH));
  const companion = resolveSecondaryChromeDispatch('companion');
  assert.equal(companion.close, false);
  assert.equal(companion.prelude, 'onClearCompanion');
  const reminder = resolveSecondaryChromeDispatch('reminder');
  assert.equal(reminder.close, true);
  assert.equal(reminder.arg, undefined);
  const copy = resolveSecondaryChromeDispatch('reminder');
  copy.handler = 'evil';
  assert.equal(resolveSecondaryChromeDispatch('reminder').handler, 'onReminder');
});

test('idle chrome: hint id inverse lookup ignores prototype keys and empties', () => {
  for (const key of [...PROTO_KEYS, '', null, undefined]) {
    assert.equal(secondaryProxyForHintId(key), null);
  }
  assert.equal(secondaryProxyForHintId('in-app-reminder'), 'reminder');
});

test('idle chrome: strict env resolution matrix', () => {
  assert.equal(resolveHandlerStrictEnv({ viteDev: true, viteProd: false }), true);
  assert.equal(resolveHandlerStrictEnv({ viteMode: 'test', viteDev: false }), true);
  assert.equal(resolveHandlerStrictEnv({ viteProd: true, viteDev: false }), false);
  assert.equal(
    resolveHandlerStrictEnv({ viteProd: false, viteDev: false, nodeEnv: 'production' }),
    false
  );
});

test('idle chrome: invokeHandler missing handler throws only in strict mode', () => {
  assert.throws(() => invokeHandler({}, 'nope', [], { strict: true }), /missing handler nope/);
  assert.equal(invokeHandler({}, 'nope', [], { strict: false }), undefined);
  assert.equal(invokeHandler(null, 'nope', [], { strict: false }), undefined);
  assert.throws(() => invokeHandler({}, ''), /requires a handler name/);
  assert.throws(() => invokeHandler({}, null), /requires a handler name/);
  assert.equal(invokeHandler({ ok: (a, b) => a + b }, 'ok', [1, 2]), 3);
});

test('idle chrome: dispatch returns unknown / blocked / missing-handler without touching host', () => {
  const calls = [];
  const host = {
    handlers: {},
    handlerStrict: false,
    close: () => calls.push('close'),
    clearStage: () => calls.push('clear')
  };
  assert.equal(dispatchSecondaryChromeProxy('__proto__', host), 'unknown');
  assert.equal(dispatchSecondaryChromeProxy('nope', host), 'unknown');
  assert.equal(dispatchSecondaryChromeProxy(null, host), 'unknown');
  assert.equal(dispatchSecondaryChromeProxy('reminder', null, { interactive: false }), 'blocked');
  assert.equal(dispatchSecondaryChromeProxy('reminder', host), 'missing-handler');
  assert.deepEqual(calls, []);
});

test('idle chrome: dispatch runs close / clearStage / stage in order', () => {
  const calls = [];
  const host = {
    handlers: {
      onCompanion: () => calls.push('handler'),
      onClearCompanion: () => calls.push('prelude')
    },
    closeFirst: true,
    close: () => calls.push('close'),
    clearStage: () => calls.push('clear'),
    addStage: (s) => calls.push('stage:' + s)
  };
  assert.equal(dispatchSecondaryChromeProxy('companion', host), 'invoked');
  // companion keeps the sheet open (close: false) but still runs its prelude.
  assert.deepEqual(calls, ['clear', 'stage:companion', 'prelude', 'handler']);

  const calls2 = [];
  const host2 = {
    handlers: {
      onCompanion: () => calls2.push('handler'),
      onClearCompanion: () => calls2.push('prelude')
    },
    closeFirst: false,
    close: () => calls2.push('close'),
    clearStage: () => calls2.push('clear'),
    addStage: (s) => calls2.push('stage:' + s)
  };
  dispatchSecondaryChromeProxy('companion', host2);
  assert.deepEqual(calls2, ['clear', 'stage:companion', 'prelude', 'handler']);

  const callsR = [];
  assert.equal(
    dispatchSecondaryChromeProxy('reminder', {
      handlers: { onReminder: () => callsR.push('handler') },
      closeFirst: true,
      close: () => callsR.push('close'),
      clearStage: () => callsR.push('clear'),
      addStage: (s) => callsR.push('stage:' + s)
    }),
    'invoked'
  );
  assert.deepEqual(callsR, ['close', 'clear', 'stage:reminder', 'handler']);
  const callsR2 = [];
  dispatchSecondaryChromeProxy('reminder', {
    handlers: { onReminder: () => callsR2.push('handler') },
    closeFirst: false,
    close: () => callsR2.push('close'),
    clearStage: () => callsR2.push('clear'),
    addStage: (s) => callsR2.push('stage:' + s)
  });
  assert.deepEqual(callsR2, ['clear', 'close', 'stage:reminder', 'handler']);

  const calls3 = [];
  dispatchSecondaryChromeProxy('companion', {
    handlers: {
      onCompanion: () => calls3.push('handler'),
      onClearCompanion: () => calls3.push('prelude')
    },
    runPrelude: false,
    close: () => {},
    clearStage: () => {},
    addStage: () => {}
  });
  assert.deepEqual(calls3, ['handler']);
});

test('idle chrome: locked rows route to the soft notice, my-practices stays browsable', () => {
  let noticed = 0;
  const prev = globalThis.__showFreeUserPaidFeatureNotice;
  globalThis.__showFreeUserPaidFeatureNotice = () => {
    noticed += 1;
  };
  try {
    const calls = [];
    const host = { handlers: {}, close: () => calls.push('close'), clearStage: () => {} };
    assert.equal(dispatchSecondaryChromeProxy('honesty', host, { locked: true }), 'invoked');
    assert.equal(noticed, 1);
    assert.deepEqual(calls, ['close']);
    globalThis.__showFreeUserPaidFeatureNotice = () => {
      throw new Error('notice failed');
    };
    assert.equal(dispatchSecondaryChromeProxy('honesty', host, { locked: true }), 'invoked');
    let opened = 0;
    assert.equal(
      dispatchSecondaryChromeProxy(
        'my-practices',
        { handlers: { onMyPractices: () => { opened += 1; } } },
        { locked: true }
      ),
      'invoked'
    );
    assert.equal(opened, 1);
  } finally {
    if (prev === undefined) delete globalThis.__showFreeUserPaidFeatureNotice;
    else globalThis.__showFreeUserPaidFeatureNotice = prev;
  }
});

test('idle chrome: null DOM targets are no-ops for lock decoration and hint dot', () => {
  assert.equal(decorateSecondaryLockButton(null, { locked: true }, (k) => k), undefined);
  assert.equal(syncSecondaryMenuHintDot(null, true), undefined);
  assert.equal(syncSecondaryMenuHintDot(undefined, false), undefined);
  assert.equal(ritualMenuLockAccessibleName(null, null), '');
  assert.equal(ritualMenuLockAccessibleName(' Row ', ' Lock '), 'Row. Lock');
  assert.equal(ritualMenuLockAccessibleName('', 'Lock'), 'Lock');
});

test('idle chrome: stage resolution priority and conflicting flags', () => {
  const base = {
    focusing: false,
    arrivalOpen: false,
    overlayActive: false,
    honestyBusy: false,
    bridgeVisible: false
  };
  assert.equal(resolveIdleChromeStage(base), 'idle');
  assert.equal(resolveIdleChromeStage({ ...base, bridgeVisible: true }), 'bridge');
  assert.equal(resolveIdleChromeStage({ ...base, overlayActive: true }), 'overlay-suppress');
  assert.equal(
    resolveIdleChromeStage({ ...base, overlayActive: true, bridgeVisible: true }),
    'overlay-suppress'
  );
  assert.equal(
    resolveIdleChromeStage({ ...base, arrivalOpen: true, overlayActive: true }),
    'arrival'
  );
  assert.equal(
    resolveIdleChromeStage({ ...base, focusing: true, arrivalOpen: true, bridgeVisible: true }),
    'focusing'
  );
  assert.equal(resolveIdleChromeStage({ ...base, postChoosePending: true }), 'arrival');
  assert.equal(shouldKeepQuickStartOnly({}), false);
  assert.equal(shouldKeepQuickStartOnly({ companionExpanded: true }), true);
});

test('idle chrome: shell projection and reverse stage mapping agree', () => {
  const proj = resolveShellChromeProjection({
    focusing: false,
    overlayActive: false,
    honestyBusy: false,
    arrivalOpen: true,
    bridgeVisible: false
  });
  // Arrival keeps Quick Start; shell flags carry keepQuickStart separately.
  assert.equal(proj.narrow.keepQuickStart, true);
  assert.equal(typeof resolveIdleChromeStageForShellFlags(proj.narrow), 'string');
  const arrival = resolveShellChromeProjection({ arrivalOpen: true, companionExpanded: true });
  assert.equal(arrival.narrow.suppressed, true);
  assert.equal(resolveIdleChromeStageForShellFlags(arrival.narrow), 'arrival');
  const bridge = resolveShellChromeProjection({ bridgeVisible: true });
  assert.equal(bridge.wide.suppressed, true);
  assert.equal(resolveIdleChromeStageForShellFlags(bridge.wide), 'bridge');
  assert.equal(resolveIdleChromeStageForShellFlags({ idle: false, suppressed: true }), 'focusing');
  assert.equal(resolveIdleChromeStageForShellFlags({ idle: true, suppressed: true }), 'overlay-suppress');
  assert.equal(resolveIdleChromeStageForShellFlags({ idle: true, suppressed: false }), 'idle');
  const empty = resolveShellChromeProjection({});
  assert.equal(empty.narrow.idle, true);
});

test('idle chrome: role visibility for each stage and unknown stage fallback', () => {
  assert.equal(resolveRoleVisibility({ stage: 'focusing', viewport: 'narrow' }).moreOrGrabber, 'edge-recall');
  assert.equal(resolveRoleVisibility({ stage: 'bridge', viewport: 'narrow' }).sit, 'hidden');
  assert.equal(resolveRoleVisibility({ stage: 'bridge', viewport: 'wide' }).sit, 'visible');
  assert.equal(resolveRoleVisibility({ stage: 'bridge', viewport: 'wide' }).actionBar, 'na');
  assert.deepEqual(
    resolveRoleVisibility({ stage: 'unknown-stage', viewport: 'wide' }),
    resolveRoleVisibility({ stage: 'idle', viewport: 'wide' })
  );
});

test('idle chrome: secondary entries have handlers, preferences group is a subset', () => {
  for (const surface of ['wide-more', 'narrow-drawer']) {
    const entries = listSecondaryChromeEntries(surface, {});
    assert.ok(entries.length > 0);
    for (const e of entries) {
      if (e.kind === 'group-label' || e.kind === 'sub-group-label') continue;
      if (!e.proxy) continue;
      const spec = resolveSecondaryChromeDispatch(e.proxy);
      assert.ok(spec, surface + ' ' + e.proxy + ' has no dispatch');
    }
    const prefs = listPreferencesGroupProxies(surface, {});
    const proxies = new Set(entries.map((e) => e.proxy).filter(Boolean));
    assert.ok(prefs.every((p) => proxies.has(p)));
  }
});

// --------------------------------------------------- scene animation dispatcher

test('scene anim: pickWeighted handles empty, bad weights and extreme rolls', () => {
  assert.equal(pickWeighted([]), null);
  assert.equal(pickWeighted(null), null);
  assert.equal(pickWeighted('abc'), null);
  const pool = [{ key: 'a', weight: 1 }, { key: 'b', weight: 3 }];
  assert.equal(pickWeighted(pool, () => 0), 'a');
  assert.equal(pickWeighted(pool, () => 0.999999), 'b');
  assert.equal(pickWeighted(pool, () => 1), 'b');
  assert.equal(pickWeighted(pool, () => NaN), 'b');
  assert.equal(pickWeighted([{ key: 'a', weight: NaN }, { key: 'b', weight: -2 }], () => 0.5), 'a');
  assert.equal(pickWeighted([{ weight: 1 }], () => 0), undefined);
});

test('scene anim: honesty duration rejects non-finite / non-number / non-positive', () => {
  for (const bad of [NaN, Infinity, -Infinity, -1, 0, '40', null, undefined, {}]) {
    assert.equal(emotionKeyForHonestyDuration(bad), null, String(bad));
  }
  assert.equal(emotionKeyForHonestyDuration(1), 'mindfulAcknowledge');
  assert.equal(emotionKeyForHonestyDuration(1000), 'goldenHaloPalms');
});

test('scene anim: gate blocks focusing, celebrate and busy overlays only', () => {
  assert.equal(canPlaySceneAnimGate({ sessionState: 'FOCUSING' }), false);
  assert.equal(canPlaySceneAnimGate({ sessionState: 'CELEBRATE' }), false);
  assert.equal(canPlaySceneAnimGate({ sessionState: 'IDLE', overlayBusy: true }), false);
  assert.equal(canPlaySceneAnimGate({ sessionState: 'IDLE' }), true);
});

test('scene anim: unknown / prototype event names do not play', () => {
  const storage = memoryStorage();
  for (const event of ['nope', '', undefined, null, ...PROTO_KEYS]) {
    const r = resolveSceneAnimation({ event, sessionState: 'IDLE', storage });
    assert.deepEqual(r, { play: false, emotionKey: null, reason: 'unknown-event' });
  }
});

test('scene anim: cooldown map drops corrupt values and prototype keys cannot pollute', () => {
  const storage = memoryStorage({
    [SCENE_ANIM_COOLDOWN_STORAGE_KEY]: '{"__proto__": {"polluted": true}, "late_night": "x", "curiosity": 50, "bad": null}'
  });
  const map = readCooldownMap(storage);
  assert.equal(map.curiosity, 50);
  assert.equal(Object.hasOwn(map, 'late_night'), false);
  assert.equal({}.polluted, undefined);
  assert.equal(isCoolingDown(storage, '__proto__', 10), false);
  markCooldown(storage, '__proto__', 100);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(readCooldownMap(storage)), Object.prototype);

  const corrupt = memoryStorage({ [SCENE_ANIM_COOLDOWN_STORAGE_KEY]: '[[[' });
  assert.deepEqual(readCooldownMap(corrupt), {});
  assert.deepEqual(readCooldownMap(null), {});
  assert.deepEqual(readCooldownMap(throwingStorage()), {});
});

test('scene anim: cooldown survives clock rollback and expires at the boundary', () => {
  const storage = memoryStorage();
  markCooldown(storage, 'late_night', 1_000_000);
  assert.equal(isCoolingDown(storage, 'late_night', 10), true);
  assert.equal(isCoolingDown(storage, 'late_night', 1_000_000 + LIFE_COOLDOWN_MS - 1), true);
  assert.equal(isCoolingDown(storage, 'late_night', 1_000_000 + LIFE_COOLDOWN_MS), false);
  assert.equal(isCoolingDown(storage, 'never', 1_000_000), false);
});

test('scene anim: quota failure keeps cooldown in memory for the session', () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    }
  };
  markCooldown(storage, 'curiosity', 5000);
  assert.equal(isCoolingDown(storage, 'curiosity', 5001), true);
});

test('scene anim: daily state normalizes corrupt shapes and stale days', () => {
  assert.deepEqual(normalizeDailySceneAnimState(null, 'D'), { dateKey: 'D', welcome: false });
  assert.deepEqual(normalizeDailySceneAnimState([], 'D'), { dateKey: 'D', welcome: false });
  assert.deepEqual(normalizeDailySceneAnimState({ dateKey: 'OLD', welcome: true }, 'D'), {
    dateKey: 'D',
    welcome: false
  });
  assert.deepEqual(normalizeDailySceneAnimState({ dateKey: 5, welcome: 1 }, 'D'), {
    dateKey: 'D',
    welcome: true
  });
  const storage = memoryStorage({ [SCENE_ANIM_DAILY_STORAGE_KEY]: 'not json' });
  assert.equal(readDailySceneAnimState(storage).welcome, false);
  assert.equal(readDailySceneAnimState(null).welcome, false);
});

test('scene anim: welcome plays once per day; gated states do not consume quota', () => {
  const storage = memoryStorage();
  const now = () => new Date(2026, 11, 22, 10, 0, 0);
  const gated = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.WELCOME_APP,
    sessionState: 'FOCUSING',
    storage,
    now
  });
  assert.equal(gated.reason, 'gate');
  const first = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.WELCOME_APP,
    sessionState: 'IDLE',
    storage,
    now,
    random: () => 0
  });
  assert.equal(first.play, true);
  const second = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.WELCOME_APP,
    sessionState: 'IDLE',
    storage,
    now,
    random: () => 0
  });
  assert.equal(second.play, false);
  assert.equal(second.reason, 'quota');
  const nextDay = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.WELCOME_APP,
    sessionState: 'IDLE',
    storage,
    now: () => new Date(2026, 11, 23, 10, 0, 0),
    random: () => 0
  });
  assert.equal(nextDay.play, true);
});

test('scene anim: null storage and throwing storage stay safe', () => {
  const r = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.CURIOSITY,
    sessionState: 'IDLE',
    storage: null,
    random: () => 0
  });
  assert.equal(typeof r.play, 'boolean');
  const t = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.CURIOSITY,
    sessionState: 'IDLE',
    storage: throwingStorage(),
    random: () => 0
  });
  assert.equal(typeof t.play, 'boolean');
  const late = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.LATE_NIGHT,
    sessionState: 'IDLE',
    storage: memoryStorage(),
    now: () => new Date('bad')
  });
  assert.equal(late.play, false);
  const honesty = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.HONESTY_COMPLETED,
    sessionState: 'CELEBRATE',
    durationMinutes: NaN,
    storage: memoryStorage()
  });
  assert.equal(honesty.reason, 'invalid-duration');
  const woke = resolveSceneAnimation({
    event: SCENE_ANIM_EVENTS.HONESTY_COMPLETED,
    sessionState: 'IDLE',
    durationMinutes: 10,
    wokeFromDormant: true,
    storage: memoryStorage()
  });
  assert.equal(woke.reason, 'dormant-wake-path');
});

// --------------------------------------------------------- focus circle beside

test('beside: code normalization and query flags', () => {
  assert.equal(normalizeBesideCode(' abcd-2345 '), 'ABCD2345');
  for (const bad of [null, undefined, 5, '', 'ABCDEFGI', 'ABCDEFG0', 'SHORT', '__PROTO__']) {
    assert.equal(normalizeBesideCode(bad), null, String(bad));
  }
  assert.equal(readBesideSeatQueryFlag('?besideSeat=0'), '0');
  assert.equal(readBesideSeatQueryFlag('besideSeat=false'), '0');
  assert.equal(readBesideSeatQueryFlag('?besideSeat=1'), null);
  assert.equal(readBesideJoinQueryCode('?besideJoin=abcd2345'), 'ABCD2345');
  assert.equal(readBesideJoinQueryCode(null), null);
  assert.equal(isBesideSeatClientEnabled('?besideSeat=0'), false);
});

test('beside: snapshot read normalizes corrupt data and non-finite counts', () => {
  assert.equal(readBesideSnapshot(null), null);
  assert.equal(readBesideSnapshot(memoryStorage()), null);
  assert.equal(readBesideSnapshot(memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '{bad' })), null);
  assert.equal(readBesideSnapshot(memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '5' })), null);
  assert.equal(readBesideSnapshot(throwingStorage()), null);
  const weird = readBesideSnapshot(
    memoryStorage({
      [BESIDE_SNAPSHOT_STORAGE_KEY]: JSON.stringify({
        unused: ['ABCDEFGH', 'bad', 5, null],
        remaining: 'x',
        besideSeatedCount: -4.7,
        invitedWasHereName: '   '
      })
    })
  );
  assert.deepEqual(weird, {
    unused: ['ABCDEFGH'],
    remaining: BESIDE_UNUSED_QUOTA,
    invitedWasHere: false,
    invitedWasHereName: null,
    besideSeatedCount: 0
  });
  const inf = readBesideSnapshot(
    memoryStorage({
      [BESIDE_SNAPSHOT_STORAGE_KEY]: '{"remaining": 1e999, "besideSeatedCount": 1e999}'
    })
  );
  assert.equal(inf.remaining, BESIDE_UNUSED_QUOTA);
  assert.equal(inf.besideSeatedCount, 0);
  const arr = readBesideSnapshot(memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '[]' }));
  assert.deepEqual(arr.unused, []);
  const proto = readBesideSnapshot(
    memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '{"__proto__": {"polluted": 1}}' })
  );
  assert.equal(proto.besideSeatedCount, 0);
  assert.equal({}.polluted, undefined);
});

test('beside: snapshot write reports quota failure and verifies read-back', () => {
  assert.equal(writeBesideSnapshot(null, {}), false);
  assert.equal(writeBesideSnapshot(throwingStorage(), { unused: [] }), false);
  const silent = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  assert.equal(writeBesideSnapshot(silent, { unused: [] }), false);
  const storage = memoryStorage();
  assert.equal(writeBesideSnapshot(storage, { unused: [], remaining: 2 }), true);
  assert.equal(writeBesideSnapshot(storage, null), true);
  assert.equal(readBesideSnapshot(storage), null);
});

test('beside: seat figures clamp non-finite, negative and oversized counts', () => {
  assert.deepEqual(besideSeatFigures(), { total: 0, seated: 0 });
  assert.deepEqual(besideSeatFigures({ memberCount: NaN, seatedCount: Infinity }), { total: 0, seated: 0 });
  assert.deepEqual(besideSeatFigures({ memberCount: -3, seatedCount: 2 }), { total: 0, seated: 0 });
  assert.deepEqual(besideSeatFigures({ memberCount: 100, seatedCount: 50 }), { total: 8, seated: 8 });
  assert.deepEqual(besideSeatFigures({ memberCount: 2, seatedCount: -1 }), { total: 2, seated: 0 });
  assert.deepEqual(besideSeatFigures({ memberCount: 3.9, seatedCount: 1.2 }), { total: 3, seated: 1 });
});

function besideMemberStorage() {
  const storage = memoryStorage();
  writeFocusCircleMembership(storage, {
    circleId: 'c1',
    memberId: 'm1',
    code: 'ABCD23',
    memberCount: 4
  });
  writeBesideSnapshot(storage, {
    unused: [],
    remaining: 5,
    invitedWasHere: false,
    invitedWasHereName: null,
    besideSeatedCount: 3
  });
  return storage;
}

async function withDesktopCloud(fn) {
  const prev = globalThis.desktopShell;
  globalThis.desktopShell = { isDesktop: true };
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete globalThis.desktopShell;
    else globalThis.desktopShell = prev;
  }
}

test('beside: noteBesideSelfSeated marks at least one and keeps other fields', () => {
  const storage = besideMemberStorage();
  noteBesideSelfSeated(storage);
  assert.equal(readBesideSnapshot(storage).besideSeatedCount, 3);
  const empty = memoryStorage();
  noteBesideSelfSeated(empty);
  assert.equal(readBesideSnapshot(empty).besideSeatedCount, 1);
});

test('beside: issuing a seat code keeps the server seated count (P2 regression)', async () => {
  await withDesktopCloud(async () => {
    const storage = besideMemberStorage();
    const r = await issueBesideSeat({
      storage,
      postJson: async () => ({
        besideCode: 'ABCDEFGH',
        besideUnused: ['ABCDEFGH'],
        besideRemaining: 4,
        besideSeatedCount: 3
      }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(r.ok, true);
    const snap = readBesideSnapshot(storage);
    assert.equal(snap.besideSeatedCount, 3);
    assert.deepEqual(snap.unused, ['ABCDEFGH']);
    assert.equal(snap.remaining, 4);
  });
});

test('beside: revoking a seat code keeps the server seated count (P2 regression)', async () => {
  await withDesktopCloud(async () => {
    const storage = besideMemberStorage();
    const r = await revokeBesideSeat({
      storage,
      code: 'ABCDEFGH',
      postJson: async () => ({ besideUnused: [], besideRemaining: 5, besideSeatedCount: 2 }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(r.ok, true);
    assert.equal(readBesideSnapshot(storage).besideSeatedCount, 2);
  });
});

test('beside: issue / revoke responses without seated count keep the stored count', async () => {
  await withDesktopCloud(async () => {
    const storage = besideMemberStorage();
    await issueBesideSeat({
      storage,
      postJson: async () => ({ besideCode: 'ABCDEFGH', besideUnused: ['ABCDEFGH'], besideRemaining: 4 }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(readBesideSnapshot(storage).besideSeatedCount, 3);
    await revokeBesideSeat({
      storage,
      code: 'ABCDEFGH',
      postJson: async () => ({ besideUnused: [], besideRemaining: 5, besideSeatedCount: 'bad' }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(readBesideSnapshot(storage).besideSeatedCount, 3);
    await revokeBesideSeat({
      storage,
      code: 'ABCDEFGH',
      postJson: async () => ({ besideUnused: [], besideRemaining: 5, besideSeatedCount: 0 }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(readBesideSnapshot(storage).besideSeatedCount, 0);
  });
});

test('beside: issue / revoke failures leave the snapshot untouched', async () => {
  await withDesktopCloud(async () => {
    const storage = besideMemberStorage();
    const before = readBesideSnapshot(storage);
    const fail = async () => {
      const e = new Error('down');
      e.status = 503;
      throw e;
    };
    const r = await issueBesideSeat({ storage, postJson: fail, getBaseUrl: () => 'https://example.invalid' });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'network');
    const bad = await issueBesideSeat({
      storage,
      postJson: async () => ({ besideCode: 'nope' }),
      getBaseUrl: () => 'https://example.invalid'
    });
    assert.equal(bad.reason, 'network');
    const rev = await revokeBesideSeat({ storage, code: 'x', postJson: fail, getBaseUrl: () => 'x' });
    assert.equal(rev.reason, 'bad_beside_code');
    assert.deepEqual(readBesideSnapshot(storage), before);

    const noCircle = memoryStorage();
    assert.equal((await issueBesideSeat({ storage: noCircle })).reason, 'need_circle');
    assert.equal((await revokeBesideSeat({ storage: noCircle, code: 'ABCDEFGH' })).reason, 'need_circle');
    assert.equal((await joinBesideSeat({ storage, code: 'ABCDEFGH' })).reason, 'already_in_circle');
    assert.equal((await joinBesideSeat({ storage: noCircle, code: 'bad' })).reason, 'bad_beside_code');
    assert.equal(storage.map.has(FOCUS_CIRCLE_STORAGE_KEY), true);
  });
});

// --------------------------------------------------------- reminder preference

test('reminder pref: normalize rejects strings, arrays, out-of-range and fractional times', () => {
  for (const bad of [
    null,
    undefined,
    '07:00',
    [],
    [{ hour: 7, minute: 0 }],
    { hour: '7', minute: 0 },
    { hour: 7, minute: '0' },
    { hour: 24, minute: 0 },
    { hour: -1, minute: 0 },
    { hour: 7, minute: 60 },
    { hour: 7.5, minute: 0 },
    { hour: NaN, minute: 0 },
    { hour: 7 }
  ]) {
    assert.equal(normalizeReminderPreference(bad), null, JSON.stringify(bad));
  }
  assert.deepEqual(normalizeReminderPreference({ hour: 23, minute: 59, enabled: false }), {
    hour: 23,
    minute: 59
  });
  assert.equal(normalizeReminderPreference({ hour: -0, minute: 0 }).minute, 0);
});

test('reminder pref: corrupt storage reads as off; throwing storage is safe', () => {
  for (const raw of ['{bad', 'null', '"07:00"', '[7,0]', '{"hour":25,"minute":0}']) {
    assert.equal(getReminderPreference({ storage: memoryStorage({ [REMINDER_PREFERENCE_STORAGE_KEY]: raw }) }), null, raw);
  }
  assert.equal(getReminderPreference({ storage: null }), null);
  assert.equal(getReminderPreference({ storage: throwingStorage() }), null);
});

test('reminder pref: quota failures return false instead of reporting success', () => {
  assert.equal(setReminderPreference({ hour: 7, minute: 0 }, { storage: throwingStorage() }), false);
  assert.equal(setReminderPreference(null, { storage: throwingStorage() }), false);
  assert.equal(setReminderPreference({ hour: 7, minute: 0 }, { storage: null }), false);
  const storage = memoryStorage();
  assert.equal(setReminderPreference({ hour: 7, minute: 61 }, { storage }), false);
  assert.equal(storage.map.has(REMINDER_PREFERENCE_STORAGE_KEY), false);
  assert.equal(setReminderPreference({ hour: 7, minute: 5 }, { storage }), true);
  assert.deepEqual(getReminderPreference({ storage }), { hour: 7, minute: 5 });
  assert.equal(setReminderPreference(null, { storage }), true);
  assert.equal(getReminderPreference({ storage }), null);
});

test('reminder pref: at-or-past boundary, midnight and invalid dates', () => {
  const pref = { hour: 8, minute: 30 };
  assert.equal(isAtOrPastReminderTime(new Date(2026, 11, 22, 8, 29), pref), false);
  assert.equal(isAtOrPastReminderTime(new Date(2026, 11, 22, 8, 30), pref), true);
  assert.equal(isAtOrPastReminderTime(new Date(2026, 11, 22, 0, 0), { hour: 0, minute: 0 }), true);
  assert.equal(isAtOrPastReminderTime(new Date(2026, 11, 22, 0, 0), { hour: 23, minute: 59 }), false);
  assert.equal(isAtOrPastReminderTime(new Date(2026, 11, 22, 23, 59), { hour: 23, minute: 59 }), true);
  assert.equal(isAtOrPastReminderTime(new Date('bad'), pref), false);
  assert.equal(isAtOrPastReminderTime(new Date(), null), false);
  assert.equal(isAtOrPastReminderTime('2026-12-22', pref), false);
});

test('reminder pref: panel notes and banner evaluation with invalid now', () => {
  const storage = memoryStorage();
  setReminderPreference({ hour: 0, minute: 0 }, { storage });
  const banner = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 11, 22, 12, 0),
    hasCompletedToday: () => false
  });
  assert.equal(banner.shouldShow, false);
  assert.equal(banner.messageKey, null);
  assert.ok(storage.getItem(REMINDER_PREFERENCE_STORAGE_KEY), "saved reminder preference remains");
  const done = evaluateInAppReminderBanner({
    storage,
    now: () => new Date(2026, 11, 22, 12, 0),
    hasCompletedToday: () => true
  });
  assert.equal(done.shouldShow, false);
  const invalid = evaluateInAppReminderBanner({
    storage,
    now: () => new Date('bad'),
    hasCompletedToday: () => false
  });
  assert.equal(invalid.shouldShow, false);
  const notes = resolveReminderPreferencePanelNotes({
    enabled: true,
    preference: { hour: 1, minute: 0 },
    now: new Date('bad')
  });
  assert.equal(notes.statusNoteKey, null);
});

test('reminder pref: banner visibility helpers tolerate missing DOM', () => {
  assert.equal(isInAppReminderBannerPaintedVisible(null), false);
  assert.equal(isInAppReminderBannerPaintedVisible({ hidden: true }), false);
  assert.equal(isPracticeStudyFirstSitInviteCoveringReminder(null), false);
  assert.equal(
    isPracticeStudyFirstSitInviteCoveringReminder({
      querySelector() {
        throw new Error('bad selector');
      }
    }),
    false
  );
  assert.equal(shouldNoteInAppReminderBannerDisplayed(null, null), false);
});

// ------------------------------------------------------------ ICS export

const ICS_BASE = {
  preference: { hour: 8, minute: 30 },
  summary: 'Sit',
  description: 'Desc',
  eventUrl: 'https://example.invalid/?product=1',
  uid: 'focus-tiger-reminder@local',
  sequence: 1,
  now: new Date(2026, 11, 22, 7, 0, 0)
};

function unfold(ics) {
  return ics.replace(/\r\n[ ]/g, '');
}

test('ics: rejects missing, non-integer and out-of-range preferences', () => {
  for (const preference of [null, undefined, {}, { hour: '8', minute: 0 }, { hour: 8.5, minute: 0 }]) {
    assert.throws(() => buildReminderIcs({ ...ICS_BASE, preference }), /ics_missing_preference/);
  }
  for (const preference of [{ hour: 24, minute: 0 }, { hour: -1, minute: 0 }, { hour: 1, minute: 60 }]) {
    assert.throws(() => buildReminderIcs({ ...ICS_BASE, preference }), /ics_invalid_preference/);
  }
});

test('ics: CRLF structure, newline injection is neutralized in every text field', () => {
  const ics = buildReminderIcs({
    ...ICS_BASE,
    summary: 'a\r\nBEGIN:VALARM\r\nACTION:DISPLAY',
    description: 'b\nEND:VEVENT\rc',
    uid: 'u\r\nATTENDEE:mailto:evil@example.com',
    eventUrl: 'https://x.invalid/\r\nEND:VEVENT'
  });
  assert.ok(ics.endsWith('\r\n'));
  assert.equal(/[^\r]\n|\r[^\n]/.test(ics), false, 'bare CR or LF');
  const lines = ics.split('\r\n').filter(Boolean);
  assert.equal(lines.filter((l) => l === 'BEGIN:VALARM').length, 0);
  assert.equal(lines.filter((l) => l === 'END:VEVENT').length, 1);
  assert.equal(lines.filter((l) => l.startsWith('ATTENDEE')).length, 0);
  assert.ok(lines.includes('UID:uATTENDEE:mailto:evil@example.com'));
  assert.ok(lines.some((l) => l.startsWith('SUMMARY:a\\nBEGIN:VALARM\\nACTION:DISPLAY')));
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[lines.length - 1], 'END:VCALENDAR');
});

test('ics: escaping handles backslashes, punctuation, empty and non-string values', () => {
  assert.equal(escapeIcsText('a\\b;c,d'), 'a\\\\b\\;c\\,d');
  assert.equal(escapeIcsText(null), '');
  assert.equal(escapeIcsText(undefined), '');
  assert.equal(escapeIcsText(12), '12');
  const ics = buildReminderIcs({ ...ICS_BASE, summary: undefined, description: null, includeAlarm: true });
  const lines = unfold(ics).split('\r\n');
  assert.ok(lines.includes('SUMMARY:'));
  assert.ok(lines.includes('DESCRIPTION:'));
  assert.equal(lines.filter((l) => l === 'BEGIN:VALARM').length, 1);
});

test('ics: folding respects 75 octets and never splits surrogate pairs', () => {
  assert.equal(foldIcsLine('short'), 'short');
  assert.equal(foldIcsLine(null), '');
  const long = 'SUMMARY:' + '静'.repeat(60) + '😀' + 'x'.repeat(40);
  const folded = foldIcsLine(long);
  for (const part of folded.split('\r\n')) {
    assert.ok(new TextEncoder().encode(part).length <= 75, part);
  }
  assert.equal(folded.replace(/\r\n /g, ''), long);
  for (const part of folded.split('\r\n')) {
    const last = part.charCodeAt(part.length - 1);
    const first = part.charCodeAt(part.startsWith(' ') ? 1 : 0);
    assert.equal(last >= 0xd800 && last <= 0xdbff, false);
    assert.equal(first >= 0xdc00 && first <= 0xdfff, false);
  }
});

test('ics: duration, repeat, sequence and date fields', () => {
  assert.equal(resolveIcsSitMinutes(NaN), 5);
  assert.equal(resolveIcsSitMinutes('abc'), 5);
  assert.equal(resolveIcsSitMinutes(7), 5);
  const ics = unfold(buildReminderIcs({ ...ICS_BASE, durationMinutes: 10, repeat: 'weekdays', sequence: NaN }));
  assert.match(ics, /DTSTART:20261222T083000/);
  assert.match(ics, /DTEND:20261222T084000/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR/);
  assert.match(ics, /SEQUENCE:1/);
  assert.equal(buildIcsRrule('nope'), 'FREQ=DAILY');
  const late = unfold(
    buildReminderIcs({ ...ICS_BASE, preference: { hour: 23, minute: 58 }, durationMinutes: 20 })
  );
  assert.match(late, /DTEND:20261223T001800/);
  const start = resolveIcsDtstart({ hour: 6, minute: 5 }, new Date(2026, 0, 2, 23, 0));
  assert.equal(start.getHours(), 6);
  assert.equal(start.getDate(), 2);
});

test('ics: non-Date now falls back to current time; URL and UID sanitize hosts', () => {
  const ics = buildReminderIcs({ ...ICS_BASE, now: 'yesterday' });
  assert.equal(/NaN/.test(ics), false);
  assert.equal(buildIcsReminderUid('https://Ex ample.com/path'), 'focus-tiger-reminder-sit-ex-ample.com@local');
  assert.equal(buildIcsReminderUid('\r\n'), 'focus-tiger-reminder-sit-web@local');
  assert.equal(buildIcsReminderUid('', true), 'focus-tiger-reminder-sit-app@local');
  assert.equal(buildIcsReminderEventUrl({ isDesktop: true, minutes: 3 }), 'focus-tiger://app/?product=1&start=sit&min=3');
  assert.equal(buildIcsReminderEventUrl({ origin: '' }), '/?product=1&start=sit&min=5');
  assert.equal(/[\r\n]/.test(buildIcsReminderEventUrl({ origin: 'https://a.b\r\nEVIL:1' })), false);
});

test('ics: sequence counter tolerates corrupt storage and quota failure', () => {
  assert.equal(peekIcsReminderSequence({ storage: null }), 0);
  assert.equal(peekIcsReminderSequence({ storage: throwingStorage() }), 0);
  for (const raw of ['{bad', '{"sequence":-1}', '{"sequence":1.5}', '[]']) {
    assert.equal(peekIcsReminderSequence({ storage: memoryStorage({ [ICS_REMINDER_SEQUENCE_STORAGE_KEY]: raw }) }), 0, raw);
  }
  const storage = memoryStorage();
  assert.equal(bumpIcsReminderSequence({ storage }), 1);
  assert.equal(bumpIcsReminderSequence({ storage }), 2);
  assert.equal(bumpIcsReminderSequence({ storage: throwingStorage() }), 1);
  assert.equal(bumpIcsReminderSequence({ storage: null }), 1);
});
