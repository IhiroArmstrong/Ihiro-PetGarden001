/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for onboarding hint auto-sync / registry, open-ended focus
// clock + nudge preference, overlay Escape stack and overlay slot arbitration.
// Pure Node, no network, no Chromium.

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { createOnboardingHintAutoSync } from './onboardingHintAutoSync.js';
import {
  HINT_IDS,
  HINT_LOCALE_KEYS,
  getHintTier,
  getHintTriggerMode,
  isClickTriggerHint,
  isDetailedHint,
  resolveOnboardingHintLocaleKey
} from './onboardingHintRegistry.js';
import {
  OPEN_ENDED_HARD_CAP_MS,
  OPEN_ENDED_MODE,
  OPEN_ENDED_NUDGE_AT_MS,
  OPEN_ENDED_REWARD_CAP_MS,
  beginOpenGap,
  closeOpenGap,
  computeOpenEndedElapsedMs,
  nudgesReached,
  openGapMs,
  planOpenEndedRestart,
  rewardCreditMsForElapsed,
  shouldAutoEndOpenEnded,
  takeOpenEndedNudges
} from './openEndedFocus.js';
import {
  OPEN_ENDED_NUDGE_STORAGE_KEY,
  isOpenEndedNudgeEnabled,
  normalizeOpenEndedNudgePreference,
  readOpenEndedNudgePreference,
  setOpenEndedNudgeEnabled
} from './openEndedNudgePreference.js';
import {
  detachOverlayEscapeListener,
  dispatchOverlayEscape,
  ensureOverlayEscapeListener,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from './overlayEscapeStack.js';
import {
  OVERLAY_SLOT_KIND,
  OVERLAY_SOURCES,
  buildOverlaySnapshot,
  canAttemptFirstCard,
  deriveSceneAnimOverlayBusy,
  requestOverlaySlot
} from './overlaySlotArbitration.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];

// ───────────────────────── onboardingHintAutoSync ─────────────────────────

describe('onboardingHintAutoSync edge guards', () => {
  let rafQueue;
  let originalRaf;

  beforeEach(() => {
    rafQueue = [];
    originalRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    };
  });

  afterEach(() => {
    if (originalRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = originalRaf;
  });

  function makeHints(overrides = {}) {
    const calls = [];
    return {
      calls,
      syncVisibleAutos(ids) {
        calls.push(['sync', ids]);
      },
      noteDiscoveryIdleVisit(gen) {
        calls.push(['note', gen]);
      },
      repositionAll() {
        calls.push(['repos']);
      },
      syncDiscoveryDots() {
        calls.push(['dots']);
      },
      ...overrides
    };
  }

  function makeSync(hints, overrides = {}) {
    let gen = 0;
    return createOnboardingHintAutoSync({
      getHints: () => hints,
      getScene: () => ({ idle: true }),
      resolveAutoHintIds: () => ['sit-button'],
      discoveryIdleVisit: { bumpBeforeHintSync: () => ++gen },
      ...overrides
    });
  }

  it('does nothing when hints are missing', () => {
    let bumped = 0;
    const sync = makeSync(null, {
      discoveryIdleVisit: { bumpBeforeHintSync: () => ++bumped }
    });
    sync();
    assert.equal(bumped, 0);
    assert.equal(rafQueue.length, 0);
  });

  it('syncs ids, notes the visit generation, then repositions on the next frame', () => {
    const hints = makeHints();
    const sync = makeSync(hints);
    sync();
    assert.deepEqual(hints.calls, [['sync', ['sit-button']], ['note', 1]]);
    assert.equal(rafQueue.length, 1);
    rafQueue.shift()();
    assert.deepEqual(hints.calls.slice(2), [['repos'], ['dots']]);
  });

  it('tolerates hints without optional methods', () => {
    const calls = [];
    const hints = { syncVisibleAutos: (ids) => calls.push(ids) };
    const sync = makeSync(hints);
    sync();
    assert.doesNotThrow(() => rafQueue.shift()());
    assert.deepEqual(calls, [['sit-button']]);
  });

  it('blocks re-entrant sync from inside resolve/sync callbacks', () => {
    const hints = makeHints();
    let sync;
    let inner = 0;
    sync = makeSync(hints, {
      resolveAutoHintIds: () => {
        inner += 1;
        sync();
        hints.syncVisibleAutos = (ids) => hints.calls.push(['sync', ids]);
        return ['inner'];
      }
    });
    sync();
    assert.equal(inner, 1);
    assert.equal(hints.calls.filter((c) => c[0] === 'sync').length, 1);
    assert.equal(rafQueue.length, 1);
  });

  it('releases the re-entrancy lock when resolveAutoHintIds throws', () => {
    const hints = makeHints();
    let fail = true;
    const sync = makeSync(hints, {
      resolveAutoHintIds: () => {
        if (fail) throw new Error('resolve failed');
        return ['ok'];
      }
    });
    assert.throws(() => sync(), /resolve failed/);
    assert.equal(rafQueue.length, 0);
    fail = false;
    sync();
    assert.deepEqual(hints.calls, [['sync', ['ok']], ['note', 2]]);
  });

  it('releases the re-entrancy lock when syncVisibleAutos throws', () => {
    let fail = true;
    const hints = makeHints({
      syncVisibleAutos(ids) {
        if (fail) throw new Error('sync failed');
        this.calls.push(['sync', ids]);
      }
    });
    const sync = makeSync(hints);
    assert.throws(() => sync(), /sync failed/);
    fail = false;
    sync();
    assert.deepEqual(hints.calls[0], ['sync', ['sit-button']]);
  });

  it('repeated syncs schedule one frame each and each frame targets its own hints instance', () => {
    const first = makeHints();
    let current = first;
    const sync = makeSync(null, { getHints: () => current });
    sync();
    const second = makeHints();
    current = second;
    sync();
    assert.equal(rafQueue.length, 2);
    rafQueue.splice(0).forEach((cb) => cb());
    assert.deepEqual(first.calls.filter((c) => c[0] === 'repos'), [['repos']]);
    assert.deepEqual(second.calls.filter((c) => c[0] === 'repos'), [['repos']]);
  });
});

// ───────────────────────── onboardingHintRegistry ─────────────────────────

describe('onboardingHintRegistry edge guards', () => {
  it('unknown ids fall back to auto / null / undefined', () => {
    assert.equal(getHintTriggerMode('no-such-hint'), 'auto');
    assert.equal(getHintTier('no-such-hint'), null);
    assert.equal(resolveOnboardingHintLocaleKey('no-such-hint'), undefined);
    assert.equal(isClickTriggerHint('no-such-hint'), false);
    assert.equal(isDetailedHint('no-such-hint'), false);
  });

  it('non-string ids do not throw', () => {
    for (const id of [undefined, null, 0, 42, {}, [], true]) {
      assert.doesNotThrow(() => getHintTriggerMode(id));
      assert.doesNotThrow(() => getHintTier(id));
      assert.doesNotThrow(() => resolveOnboardingHintLocaleKey(id));
    }
  });

  it('derived maps are frozen and 1:1 with HINT_IDS', () => {
    assert.equal(Object.isFrozen(HINT_LOCALE_KEYS), true);
    for (const id of HINT_IDS) {
      assert.equal(typeof HINT_LOCALE_KEYS[id], 'string');
      if (id !== 'ambient-soundscape') assert.equal(resolveOnboardingHintLocaleKey(id), HINT_LOCALE_KEYS[id]);
      assert.ok(['auto', 'click', 'manual', 'legacy'].includes(getHintTriggerMode(id)));
    }
    assert.equal(new Set(HINT_IDS).size, HINT_IDS.length);
  });

  it('prototype-named ids never pollute Object.prototype', () => {
    for (const key of PROTO_KEYS) {
      getHintTriggerMode(key);
      getHintTier(key);
      resolveOnboardingHintLocaleKey(key);
    }
    assert.equal(Object.prototype['sit-button'], undefined);
    assert.equal({}.polluted, undefined);
  });

  it('observation: prototype-named ids read inherited members instead of the unknown-id fallback', () => {
    // Documents current behavior (not reachable in production: ids come from the
    // registry / literals). If the registry switches to own-property lookups,
    // update these expectations to the fallback values.
    assert.equal(typeof getHintTriggerMode('constructor'), 'function');
    assert.equal(typeof getHintTier('toString'), 'function');
    assert.equal(typeof resolveOnboardingHintLocaleKey('__proto__'), 'object');
  });
});

// ───────────────────────── openEndedFocus ─────────────────────────

describe('openEndedFocus edge guards', () => {
  const T0 = 1_800_000_000_000;
  const base = (o = {}) => ({
    mode: OPEN_ENDED_MODE,
    startedAtMs: T0,
    pausedTotalMs: 0,
    lastActiveAtMs: T0,
    ...o
  });

  it('clock rollback never yields negative elapsed', () => {
    assert.equal(computeOpenEndedElapsedMs(base(), T0 - 60_000), 0);
    assert.equal(shouldAutoEndOpenEnded(base(), T0 - 60_000), false);
  });

  it('non-finite now / start collapse to 0 instead of NaN', () => {
    for (const now of [NaN, undefined, Infinity, -Infinity, 'abc']) {
      const v = computeOpenEndedElapsedMs(base(), now);
      assert.equal(Number.isFinite(v), true);
    }
    assert.equal(computeOpenEndedElapsedMs(base(), NaN), 0);
    assert.equal(computeOpenEndedElapsedMs(base({ startedAtMs: NaN }), T0 + 1000), 0);
    assert.equal(computeOpenEndedElapsedMs(null, T0), 0);
    assert.equal(computeOpenEndedElapsedMs(base({ mode: 'fixed' }), T0 + 1000), 0);
  });

  it('non-finite or negative paused totals are ignored', () => {
    for (const p of [NaN, Infinity, -5000, undefined, 'x']) {
      assert.equal(computeOpenEndedElapsedMs(base({ pausedTotalMs: p }), T0 + 1000), 1000);
    }
  });

  it('very long sessions clamp at the 24h hard cap and rewards at 20h', () => {
    const week = 7 * 24 * 60 * 60 * 1000;
    assert.equal(computeOpenEndedElapsedMs(base(), T0 + week), OPEN_ENDED_HARD_CAP_MS);
    assert.equal(shouldAutoEndOpenEnded(base(), T0 + week), true);
    assert.equal(rewardCreditMsForElapsed(week), OPEN_ENDED_REWARD_CAP_MS);
    for (const v of [NaN, -1, undefined, 'x', Infinity]) {
      assert.equal(rewardCreditMsForElapsed(v), 0);
    }
  });

  it('pause gaps: repeated begin is idempotent, rollback gap is zero, close without gap is a no-op', () => {
    const g = beginOpenGap(base(), T0 + 1000);
    assert.equal(beginOpenGap(g, T0 + 5000), g);
    assert.equal(openGapMs(g, T0 - 5000), 0);
    assert.equal(computeOpenEndedElapsedMs(g, T0 + 11_000), 1000);
    const closed = closeOpenGap(g, T0 - 5000);
    assert.equal(closed.pausedTotalMs, 0);
    assert.equal(closed.openGapStartedAtMs, null);
    const s = base();
    assert.equal(closeOpenGap(s, T0 + 1), s);
  });

  it('closeOpenGap adds the gap and keeps elapsed continuous across resume', () => {
    const g = beginOpenGap(base(), T0 + 10_000);
    const c = closeOpenGap(g, T0 + 40_000);
    assert.equal(c.pausedTotalMs, 30_000);
    assert.equal(computeOpenEndedElapsedMs(c, T0 + 50_000), 20_000);
  });

  it('nudges: non-finite elapsed yields none, disabled yields none, crossings dedupe', () => {
    for (const v of [NaN, undefined, 'x']) assert.deepEqual(nudgesReached(v), []);
    assert.deepEqual(nudgesReached(Infinity), []);
    const [first, second] = OPEN_ENDED_NUDGE_AT_MS;
    assert.deepEqual(nudgesReached(first - 1), []);
    assert.deepEqual(nudgesReached(first), [first]);
    assert.deepEqual(takeOpenEndedNudges(second), { showMs: second, markShownMs: [first, second] });
    assert.deepEqual(takeOpenEndedNudges(second, { alreadyShownMs: [first, second] }), {
      showMs: null,
      markShownMs: []
    });
    assert.deepEqual(takeOpenEndedNudges(second, { enabled: false }), { showMs: null, markShownMs: [] });
  });

  it('restart: closed / non-open / null sessions return none; rollback now does not credit downtime', () => {
    assert.deepEqual(planOpenEndedRestart(null, T0), { action: 'none' });
    assert.deepEqual(planOpenEndedRestart(base({ closed: true }), T0), { action: 'none' });
    assert.deepEqual(planOpenEndedRestart(base({ mode: 'fixed' }), T0), { action: 'none' });
    const plan = planOpenEndedRestart(base({ lastActiveAtMs: T0 + 600_000 }), T0);
    assert.equal(plan.action, 'ask');
    assert.equal(plan.resumeElapsedMs, 0);
    assert.equal(plan.endElapsedMs, 600_000);
    const nanNow = planOpenEndedRestart(base({ lastActiveAtMs: T0 + 600_000 }), NaN);
    assert.equal(nanNow.resumeElapsedMs, 0);
  });

  it('restart at or past the hard cap auto-ends with capped reward', () => {
    const plan = planOpenEndedRestart(
      base({ lastActiveAtMs: T0 + OPEN_ENDED_HARD_CAP_MS + 5 }),
      T0 + OPEN_ENDED_HARD_CAP_MS + 10
    );
    assert.equal(plan.action, 'auto-end');
    assert.equal(plan.elapsedMs, OPEN_ENDED_HARD_CAP_MS);
    assert.equal(plan.rewardCreditMs, OPEN_ENDED_REWARD_CAP_MS);
  });
});

// ───────────────────────── openEndedNudgePreference ─────────────────────────

describe('openEndedNudgePreference edge guards', () => {
  function memoryStorage(seed = {}, opts = {}) {
    const data = new Map(Object.entries(seed));
    return {
      data,
      getItem(key) {
        if (opts.getThrows) throw new Error('denied');
        return data.has(key) ? data.get(key) : null;
      },
      setItem(key, value) {
        if (opts.quota) {
          const e = new Error('quota');
          e.name = 'QuotaExceededError';
          throw e;
        }
        if (opts.silentDrop) return;
        data.set(key, String(value));
      }
    };
  }

  it('corrupt or non-object payloads fall back to enabled', () => {
    for (const raw of ['{bad', 'null', '[]', '"x"', '5', 'true']) {
      const s = memoryStorage({ [OPEN_ENDED_NUDGE_STORAGE_KEY]: raw });
      assert.deepEqual(readOpenEndedNudgePreference(s), { enabled: true }, raw);
    }
    for (const raw of [null, undefined, [], 'x', 3]) {
      assert.deepEqual(normalizeOpenEndedNudgePreference(raw), { enabled: true });
    }
  });

  it('only a strict boolean false disables; odd truthy/falsy values stay enabled', () => {
    for (const enabled of ['false', 0, null, 'off']) {
      assert.deepEqual(normalizeOpenEndedNudgePreference({ enabled }), { enabled: true });
    }
    assert.deepEqual(normalizeOpenEndedNudgePreference({ enabled: false }), { enabled: false });
  });

  it('storage read errors and missing storage fall back to enabled', () => {
    assert.deepEqual(readOpenEndedNudgePreference(memoryStorage({}, { getThrows: true })), {
      enabled: true
    });
    assert.equal(isOpenEndedNudgeEnabled(null), true);
  });

  it('a stored own __proto__ payload does not pollute Object.prototype', () => {
    const s = memoryStorage({
      [OPEN_ENDED_NUDGE_STORAGE_KEY]: '{"__proto__":{"enabled":false},"constructor":{"enabled":false}}'
    });
    assert.deepEqual(readOpenEndedNudgePreference(s), { enabled: true });
    assert.equal({}.enabled, undefined);
  });

  it('quota failure reports saved:false and leaves the previous stored value', () => {
    const s = memoryStorage({ [OPEN_ENDED_NUDGE_STORAGE_KEY]: '{"enabled":true}' }, { quota: true });
    assert.deepEqual(setOpenEndedNudgeEnabled(s, false), { enabled: false, saved: false });
    assert.equal(s.data.get(OPEN_ENDED_NUDGE_STORAGE_KEY), '{"enabled":true}');
  });

  it('silently dropped writes are detected by read-back', () => {
    const fresh = memoryStorage({}, { silentDrop: true });
    assert.deepEqual(setOpenEndedNudgeEnabled(fresh, false), { enabled: false, saved: false });
    const existing = memoryStorage(
      { [OPEN_ENDED_NUDGE_STORAGE_KEY]: '{"enabled":true}' },
      { silentDrop: true }
    );
    assert.deepEqual(setOpenEndedNudgeEnabled(existing, false), { enabled: false, saved: false });
  });

  it('missing storage reports unsaved; round trip off then on persists', () => {
    assert.deepEqual(setOpenEndedNudgeEnabled(null, false), { enabled: false, saved: false });
    const s = memoryStorage();
    assert.deepEqual(setOpenEndedNudgeEnabled(s, false), { enabled: false, saved: true });
    assert.equal(isOpenEndedNudgeEnabled(s), false);
    assert.deepEqual(setOpenEndedNudgeEnabled(s, true), { enabled: true, saved: true });
    assert.equal(isOpenEndedNudgeEnabled(s), true);
  });
});

// ───────────────────────── overlayEscapeStack ─────────────────────────

describe('overlayEscapeStack edge guards', () => {
  beforeEach(() => resetOverlayEscapeStackForTests());
  afterEach(() => resetOverlayEscapeStackForTests());

  const esc = () => ({
    key: 'Escape',
    prevented: 0,
    stopped: 0,
    preventDefault() {
      this.prevented += 1;
    },
    stopImmediatePropagation() {
      this.stopped += 1;
    }
  });

  it('Escape with an empty stack is not handled', () => {
    const e = esc();
    assert.equal(dispatchOverlayEscape(e), false);
    assert.equal(e.prevented, 0);
  });

  it('null / non-Escape events are ignored without touching the stack', () => {
    pushOverlayEscapeLayer({ id: 'a', dismiss() {} });
    assert.equal(dispatchOverlayEscape(null), false);
    assert.equal(dispatchOverlayEscape(undefined), false);
    assert.equal(dispatchOverlayEscape({ key: 'Esc' }), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['a']);
  });

  it('LIFO: each Escape reaches only the current top layer', () => {
    const closed = [];
    const pops = {};
    for (const id of ['a', 'b', 'c']) {
      pops[id] = pushOverlayEscapeLayer({
        id,
        dismiss() {
          closed.push(id);
          pops[id]();
        }
      });
    }
    dispatchOverlayEscape(esc());
    dispatchOverlayEscape(esc());
    dispatchOverlayEscape(esc());
    assert.deepEqual(closed, ['c', 'b', 'a']);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    assert.equal(dispatchOverlayEscape(esc()), false);
  });

  it('a throwing top dismiss is removed so the stack never gets stuck', () => {
    const closed = [];
    pushOverlayEscapeLayer({ id: 'a', dismiss: () => closed.push('a') });
    pushOverlayEscapeLayer({
      id: 'boom',
      dismiss() {
        throw new Error('dismiss failed');
      }
    });
    const e = esc();
    assert.equal(dispatchOverlayEscape(e), true);
    assert.equal(e.stopped, 1);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['a']);
    dispatchOverlayEscape(esc());
    assert.deepEqual(closed, ['a']);
  });

  it('a dismiss that pops itself and then throws does not remove the layer below', () => {
    pushOverlayEscapeLayer({ id: 'base', dismiss() {} });
    let pop;
    pop = pushOverlayEscapeLayer({
      id: 'self',
      dismiss() {
        pop();
        throw new Error('after pop');
      }
    });
    dispatchOverlayEscape(esc());
    assert.deepEqual(peekOverlayEscapeStackIds(), ['base']);
  });

  it('re-registering the same id moves it to the top and stale pops are harmless', () => {
    const stale = pushOverlayEscapeLayer({ id: 'x', dismiss() {} });
    pushOverlayEscapeLayer({ id: 'y', dismiss() {} });
    pushOverlayEscapeLayer({ id: 'x', dismiss() {} });
    assert.deepEqual(peekOverlayEscapeStackIds(), ['y', 'x']);
    stale();
    stale();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['y', 'x']);
  });

  it('pop is idempotent and only removes its own layer', () => {
    const pa = pushOverlayEscapeLayer({ id: 'a', dismiss() {} });
    pushOverlayEscapeLayer({ id: 'b', dismiss() {} });
    pa();
    pa();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['b']);
  });

  it('anonymous layers stack independently; non-function dismiss returns a no-op pop', () => {
    const p1 = pushOverlayEscapeLayer({ dismiss() {} });
    pushOverlayEscapeLayer({ dismiss() {} });
    assert.deepEqual(peekOverlayEscapeStackIds(), ['overlay', 'overlay']);
    p1();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['overlay']);
    const noop = pushOverlayEscapeLayer({ id: 'bad' });
    assert.equal(typeof noop, 'function');
    assert.doesNotThrow(() => noop());
    assert.doesNotThrow(() => pushOverlayEscapeLayer());
    assert.deepEqual(peekOverlayEscapeStackIds(), ['overlay']);
  });

  it('global listener binds once per document, rebinds on document swap, detaches idempotently', () => {
    const makeDoc = () => {
      const listeners = [];
      return {
        listeners,
        addEventListener(type, fn, cap) {
          listeners.push([type, fn, cap]);
        },
        removeEventListener(type, fn) {
          const i = listeners.findIndex((l) => l[0] === type && l[1] === fn);
          if (i >= 0) listeners.splice(i, 1);
        }
      };
    };
    const hadDoc = 'document' in globalThis;
    const prevDoc = globalThis.document;
    try {
      const d1 = makeDoc();
      globalThis.document = d1;
      ensureOverlayEscapeListener();
      ensureOverlayEscapeListener();
      assert.equal(d1.listeners.length, 1);
      assert.equal(d1.listeners[0][2], true);
      const d2 = makeDoc();
      globalThis.document = d2;
      ensureOverlayEscapeListener();
      assert.equal(d1.listeners.length, 0);
      assert.equal(d2.listeners.length, 1);
      detachOverlayEscapeListener();
      detachOverlayEscapeListener();
      assert.equal(d2.listeners.length, 0);
    } finally {
      if (hadDoc) globalThis.document = prevDoc;
      else delete globalThis.document;
    }
  });

  it('ensure without a document is a no-op', () => {
    const hadDoc = 'document' in globalThis;
    const prevDoc = globalThis.document;
    try {
      delete globalThis.document;
      assert.doesNotThrow(() => ensureOverlayEscapeListener());
      assert.doesNotThrow(() => detachOverlayEscapeListener());
    } finally {
      if (hadDoc) globalThis.document = prevDoc;
    }
  });
});

// ───────────────────────── overlaySlotArbitration ─────────────────────────

describe('overlaySlotArbitration edge guards', () => {
  const show = (source, snapshot, extra = {}) =>
    requestOverlaySlot({ source, intent: 'show', snapshot, ...extra });

  it('empty snapshot defaults to idle with every flag false', () => {
    const s = buildOverlaySnapshot();
    assert.equal(s.sessionState, 'IDLE');
    assert.equal(s.arrivalOpen, false);
    assert.equal(s.honestyPhase, 'hidden');
    assert.equal(buildOverlaySnapshot({ honestyPhase: 7 }).honestyPhase, 'hidden');
  });

  it('snapshot built from a JSON __proto__ payload does not inherit flags or pollute', () => {
    const s = buildOverlaySnapshot(JSON.parse('{"__proto__":{"arrivalOpen":true}}'));
    assert.equal(s.arrivalOpen, false);
    assert.equal({}.arrivalOpen, undefined);
  });

  it('hide intent never shows; occupy-busy is always allowed', () => {
    const busy = buildOverlaySnapshot({ arrivalOpen: true, sessionState: 'FOCUSING' });
    assert.deepEqual(requestOverlaySlot({ source: OVERLAY_SOURCES.TEA_BUBBLE, intent: 'hide', snapshot: busy }), {
      canShow: false,
      mustYieldTo: [],
      reason: 'hide-intent'
    });
    assert.equal(
      requestOverlaySlot({ source: OVERLAY_SOURCES.TEA_BUBBLE, intent: 'occupy-busy', snapshot: busy })
        .canShow,
      true
    );
  });

  it('a primary overlay forces other sources to yield to it but not itself', () => {
    const s = buildOverlaySnapshot({ arrivalOpen: true });
    const tea = show(OVERLAY_SOURCES.TEA_BUBBLE, s);
    assert.equal(tea.canShow, false);
    assert.ok(tea.mustYieldTo.includes(OVERLAY_SOURCES.ARRIVAL));
    assert.equal(show(OVERLAY_SOURCES.ARRIVAL, s).canShow, true);
  });

  it('session hard gate blocks ordinary sources while focusing', () => {
    const s = buildOverlaySnapshot({ sessionState: 'FOCUSING' });
    const tea = show(OVERLAY_SOURCES.TEA_BUBBLE, s);
    assert.equal(tea.canShow, false);
    assert.ok(tea.mustYieldTo.includes('session-hard-gate'));
    const pending = buildOverlaySnapshot({ completionPending: true });
    assert.equal(show(OVERLAY_SOURCES.TEA_BUBBLE, pending).canShow, false);
  });

  it('growth cards yield to a higher-priority open growth card', () => {
    const s = buildOverlaySnapshot({ coldStartGoalOpen: true });
    const compass = show(OVERLAY_SOURCES.GROWTH_COMPASS, s, { kind: OVERLAY_SLOT_KIND.GROWTH_CARD });
    assert.equal(compass.canShow, false);
    assert.ok(compass.mustYieldTo.includes(OVERLAY_SOURCES.COLD_START_GOAL));
  });

  it('mustYieldTo has no duplicates', () => {
    const s = buildOverlaySnapshot({ arrivalOpen: true, sessionState: 'FOCUSING' });
    const r = show(OVERLAY_SOURCES.TEA_BUBBLE, s);
    assert.equal(new Set(r.mustYieldTo).size, r.mustYieldTo.length);
  });

  it('unknown and prototype-named sources are decided without throwing or pollution', () => {
    const idle = buildOverlaySnapshot({});
    for (const source of ['no-such-source', ...PROTO_KEYS, undefined]) {
      const r = show(source, idle);
      assert.equal(typeof r.canShow, 'boolean');
      assert.ok(Array.isArray(r.mustYieldTo));
      assert.equal(typeof canAttemptFirstCard(source, idle), 'boolean');
    }
    const focusing = buildOverlaySnapshot({ sessionState: 'FOCUSING' });
    assert.equal(show('__proto__', focusing).canShow, false);
    assert.equal({}.canShow, undefined);
  });

  it('derive helpers tolerate sparse snapshots', () => {
    assert.equal(deriveSceneAnimOverlayBusy(buildOverlaySnapshot({})), false);
    assert.equal(deriveSceneAnimOverlayBusy(buildOverlaySnapshot({ honestyPhase: 'prompt' })), true);
  });
});
