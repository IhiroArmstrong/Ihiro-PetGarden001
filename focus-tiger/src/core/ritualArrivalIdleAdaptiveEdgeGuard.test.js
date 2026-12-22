/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  RITUAL_IDS,
  RITUAL_CATALOG,
  isRitualId,
  getRitualConfig,
  listRitualConfigs,
  createRitualFlowState,
  getCurrentStep,
  advanceRitualStep,
  continueWelcome,
  selectRitualChip,
  completeRitualBreath,
  advanceRitualPrompt,
  finishRitualEnd,
  leaveRitualFlow,
  isRitualFlowDone
} from './RitualFlow.js';

import {
  MICRO_RITUAL_DURATION_OPTIONS_MINUTES,
  MICRO_RITUAL_MS_DEFAULT,
  MICRO_RITUAL_MS_MIN,
  MICRO_RITUAL_MS_MAX,
  MICRO_RITUAL_BREATH_PHASE_MS,
  MICRO_RITUAL_DURATION_MINUTES,
  microRitualMinutesToMs,
  normalizeMicroRitualMinutes,
  isInhalePhase,
  shouldCompleteMicroRitualByWallClock,
  resolveMicroRitualMs,
  hasMicroRitualMsOverride
} from './MicroRitual.js';

import {
  ARRIVAL_STEPS,
  ARRIVAL_NOTICE_REPLY_MS,
  ARRIVAL_NOTICE_DISCLOSURE_EXTRA_MS,
  arrivalNoticeReplyDwellMs,
  createArrivalPracticeState,
  advanceArrivalStep,
  skipArrivalPracticeEntirely,
  selectArrivalNotice,
  selectArrivalChoose,
  skipArrivalChoose,
  getNoticeOption,
  getChooseOption
} from './ArrivalPractice.js';

import { AcrossToolsIdleGuard } from './AcrossToolsIdleGuard.js';
import { ACROSS_TOOLS_IDLE_THRESHOLD_MS } from './FocusSession.js';

import { IdleChromeFacade } from './IdleChromeFacade.js';
import {
  NARROW_STAGE_CLASS,
  WIDE_STAGE_CLASS
} from './idleChromeOrchestration.js';

import {
  ADAPTIVE_NEXT_PRACTICE_IDS,
  ADAPTIVE_NEXT_HOURLY_MS,
  normalizeAdaptiveNextPracticeState,
  readAdaptiveNextPracticeState,
  writeAdaptiveNextPracticeState,
  queueAdaptiveNextSitMinutes,
  consumeAdaptiveNextSitMinutes,
  selectAdaptiveNextPractice,
  isAdaptiveNextHourlyInviteUsed,
  adaptiveNextCopyKey
} from './adaptiveNextPractice.js';

function createMemoryStorage({ throwOnSet = false } = {}) {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (throwOnSet) throw new DOMException('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    }
  };
}

function createFakeEventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn();
    },
    count(type) {
      return listeners.get(type)?.size || 0;
    },
    totalCount() {
      let n = 0;
      for (const set of listeners.values()) n += set.size;
      return n;
    }
  };
}

describe('RitualFlow edge guards', () => {
  it('rejects unknown and prototype keys in isRitualId, getRitualConfig, createRitualFlowState', () => {
    for (const bad of ['__proto__', 'constructor', 'toString', 'valueOf', '', null, undefined, 123]) {
      assert.equal(isRitualId(/** @type {any} */ (bad)), false);
      assert.equal(getRitualConfig(/** @type {any} */ (bad)), null);
      assert.throws(() => createRitualFlowState(/** @type {any} */ (bad)), /unknown ritualId/);
    }
    assert.equal(listRitualConfigs().length, Object.keys(RITUAL_CATALOG).length);
  });

  it('guards getCurrentStep and advanceRitualStep against null and invalid stepIndex', () => {
    assert.equal(getCurrentStep(/** @type {any} */ (null)), null);
    assert.equal(getCurrentStep(/** @type {any} */ (undefined)), null);
    assert.equal(getCurrentStep({ ritualId: 'unknown', stepIndex: 0 }), null);

    const base = createRitualFlowState(RITUAL_IDS.MORNING);
    for (const badIndex of [-1, -100, Number.NaN, Infinity, 1.5, 999]) {
      const broken = { ...base, stepIndex: badIndex };
      assert.equal(getCurrentStep(broken), null);
      const advanced = advanceRitualStep(broken);
      assert.deepEqual(advanced, broken);
    }
    assert.equal(advanceRitualStep(/** @type {any} */ (null)), null);

    // Stepping past final index marks completed
    const lastIdx = RITUAL_CATALOG.morning.steps.length - 1;
    const pastEnd = advanceRitualStep({ ...base, stepIndex: lastIdx });
    assert.equal(pastEnd.completed, true);
  });

  it('prevents post-terminal mutations after leftEarly or completed', () => {
    let state = createRitualFlowState(RITUAL_IDS.MORNING);
    state = continueWelcome(state); // chips step (arrival)
    const left = leaveRitualFlow(state);
    assert.equal(left.leftEarly, true);
    assert.equal(left.completed, false);
    assert.equal(isRitualFlowDone(left), true);

    // Calling chip selection after leftEarly must NOT mutate selections
    const afterChip = selectRitualChip(left, 'calm');
    assert.deepEqual(afterChip, left);
    assert.equal(afterChip.selections.arrival, undefined);

    // Calling finishRitualEnd on an end-step state that already leftEarly must NOT mark completed
    const endStepIdx = RITUAL_CATALOG.morning.steps.length - 1;
    const leftAtEnd = leaveRitualFlow({ ...state, stepIndex: endStepIdx });
    const afterFinish = finishRitualEnd(leftAtEnd);
    assert.equal(afterFinish.leftEarly, true);
    assert.equal(afterFinish.completed, false);

    // Calling leaveRitualFlow after completed must preserve completed: true
    const done = finishRitualEnd({ ...state, stepIndex: endStepIdx });
    assert.equal(done.completed, true);
    assert.equal(done.leftEarly, false);
    const lateLeave = leaveRitualFlow(done);
    assert.equal(lateLeave.completed, true);
    assert.equal(lateLeave.leftEarly, false);

    // Other step transitions on completed/null state are safe no-ops
    assert.deepEqual(continueWelcome(done), done);
    assert.deepEqual(completeRitualBreath(done), done);
    assert.deepEqual(advanceRitualPrompt(done, { skipped: true }), done);
    assert.equal(continueWelcome(/** @type {any} */ (null)), null);
    assert.equal(leaveRitualFlow(/** @type {any} */ (null)), null);
    assert.equal(isRitualFlowDone(/** @type {any} */ (null)), false);
  });

  it('ignores mismatched step actions cleanly', () => {
    const s = createRitualFlowState(RITUAL_IDS.MORNING); // welcome step
    assert.deepEqual(selectRitualChip(s, 'calm'), s);
    assert.deepEqual(completeRitualBreath(s), s);
    assert.deepEqual(advanceRitualPrompt(s), s);
    assert.deepEqual(finishRitualEnd(s), s);
    const s1 = continueWelcome(s); // chips step
    assert.deepEqual(continueWelcome(s1), s1);
  });
});

describe('MicroRitual edge guards', () => {
  it('normalizes invalid durations and minutes safely', () => {
    for (const bad of [0, -5, Number.NaN, Infinity, -Infinity, null, undefined, 'abc']) {
      assert.equal(microRitualMinutesToMs(/** @type {any} */ (bad)), MICRO_RITUAL_MS_DEFAULT);
      assert.equal(normalizeMicroRitualMinutes(bad), MICRO_RITUAL_DURATION_MINUTES);
    }
    for (const valid of MICRO_RITUAL_DURATION_OPTIONS_MINUTES) {
      assert.equal(normalizeMicroRitualMinutes(valid), valid);
      assert.equal(normalizeMicroRitualMinutes(String(valid)), valid);
      assert.equal(microRitualMinutesToMs(valid), valid * 60_000);
    }
    assert.equal(normalizeMicroRitualMinutes(2), MICRO_RITUAL_DURATION_MINUTES);
  });

  it('guards isInhalePhase against zero/non-finite phaseMs and elapsedMs', () => {
    assert.equal(isInhalePhase(1_000, 0), true);
    assert.equal(isInhalePhase(2_500, Number.NaN), false);
    assert.equal(isInhalePhase(2_500, Infinity), false);
    assert.equal(isInhalePhase(2_500, -Infinity), false);
    // Finite sub-1ms / negative phase clamps to 1ms (pinned by ritualBreathBeat contract)
    assert.equal(isInhalePhase(1, 0.5), false);
    assert.equal(isInhalePhase(2, -5), true);

    // Non-finite / negative elapsedMs falls back to 0 (inhale)
    assert.equal(isInhalePhase(-100, MICRO_RITUAL_BREATH_PHASE_MS), true);
    assert.equal(isInhalePhase(Number.NaN, MICRO_RITUAL_BREATH_PHASE_MS), true);
    assert.equal(isInhalePhase(Infinity, MICRO_RITUAL_BREATH_PHASE_MS), true);
  });

  it('guards shouldCompleteMicroRitualByWallClock against non-finite clocks and durations', () => {
    assert.equal(shouldCompleteMicroRitualByWallClock(null, 60_000, 100_000), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(Number.NaN, 60_000, 100_000), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(Infinity, 60_000, 100_000), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(1_000, 0, 100_000), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(1_000, -500, 100_000), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(1_000, Infinity, 100_000), false);
    // Regression: Infinity nowMs must not falsely complete
    assert.equal(shouldCompleteMicroRitualByWallClock(1_000, 60_000, Infinity), false);
    assert.equal(shouldCompleteMicroRitualByWallClock(1_000, 60_000, Number.NaN), false);
    // Clock regression
    assert.equal(shouldCompleteMicroRitualByWallClock(10_000, 5_000, 8_000), false);
    // Exact boundary
    assert.equal(shouldCompleteMicroRitualByWallClock(10_000, 5_000, 15_000), true);
  });

  it('clamps resolveMicroRitualMs and checks hasMicroRitualMsOverride cleanly', () => {
    assert.equal(resolveMicroRitualMs(''), MICRO_RITUAL_MS_DEFAULT);
    assert.equal(resolveMicroRitualMs('?microRitualMs=abc'), MICRO_RITUAL_MS_DEFAULT);
    assert.equal(resolveMicroRitualMs('?microRitualMs=10'), MICRO_RITUAL_MS_MIN);
    assert.equal(resolveMicroRitualMs('?microRitualMs=-100'), MICRO_RITUAL_MS_MIN);
    assert.equal(resolveMicroRitualMs('?microRitualMs=999999999'), MICRO_RITUAL_MS_MAX);
    assert.equal(resolveMicroRitualMs('?microRitualMs=1234.6'), 1235);
    assert.equal(hasMicroRitualMsOverride(''), false);
    assert.equal(hasMicroRitualMsOverride('?microRitualMs='), false);
    assert.equal(hasMicroRitualMsOverride('?microRitualMs=500'), true);
  });
});

describe('ArrivalPractice edge guards', () => {
  it('handles null/undefined options in arrivalNoticeReplyDwellMs and selectArrivalChoose', () => {
    assert.equal(arrivalNoticeReplyDwellMs(), ARRIVAL_NOTICE_REPLY_MS);
    assert.equal(arrivalNoticeReplyDwellMs(/** @type {any} */ (null)), ARRIVAL_NOTICE_REPLY_MS);
    assert.equal(
      arrivalNoticeReplyDwellMs({ hasDisclosure: true }),
      ARRIVAL_NOTICE_REPLY_MS + ARRIVAL_NOTICE_DISCLOSURE_EXTRA_MS
    );

    const s0 = createArrivalPracticeState();
    const sNull = selectArrivalChoose(s0, /** @type {any} */ (null));
    assert.equal(sNull.step, ARRIVAL_STEPS.READY);
    assert.equal(sNull.chooseText, '');
    assert.equal(sNull.chooseSource, null);

    const sInvalidSource = selectArrivalChoose(s0, { text: '  deep work  ', source: /** @type {any} */ ('hacked') });
    assert.equal(sInvalidSource.chooseText, 'deep work');
    assert.equal(sInvalidSource.chooseSource, null);

    const sBlank = selectArrivalChoose(s0, { text: '   ', source: 'typed' });
    assert.equal(sBlank.chooseText, '');
    assert.equal(sBlank.chooseSource, null);
  });

  it('rejects unknown/prototype notice & choose ids and stays idempotent at READY', () => {
    let s = createArrivalPracticeState();
    for (const bad of ['__proto__', 'constructor', 'toString', 'unknown', null]) {
      assert.equal(getNoticeOption(/** @type {any} */ (bad)), null);
      assert.equal(getChooseOption(/** @type {any} */ (bad)), null);
      s = selectArrivalNotice(s, /** @type {any} */ (bad));
      assert.equal(s.noticeId, null);
    }
    assert.equal(getNoticeOption('calm')?.id, 'calm');
    assert.equal(getChooseOption('reading')?.id, 'reading');

    s = selectArrivalNotice(s, 'calm');
    assert.equal(s.noticeId, 'calm');
    const skipped = skipArrivalPracticeEntirely(s);
    assert.equal(skipped.step, ARRIVAL_STEPS.READY);
    assert.equal(skipped.noticeId, null);
    assert.equal(skipped.skippedAll, true);
    assert.deepEqual(advanceArrivalStep(skipped), skipped);

    const skippedChoose = skipArrivalChoose({ ...s, chooseText: 'x', chooseSource: 'typed' });
    assert.equal(skippedChoose.chooseText, '');
    assert.equal(skippedChoose.chooseSource, null);
    assert.equal(skippedChoose.step, ARRIVAL_STEPS.READY);
  });
});

describe('AcrossToolsIdleGuard edge guards', () => {
  it('prevents listener/timer leaks on duplicate start(), repeated stop(), and missing refs', () => {
    const doc = createFakeEventTarget();
    const win = createFakeEventTarget();
    let now = 1_000;
    const origSetInterval = globalThis.setInterval;
    const origClearInterval = globalThis.clearInterval;
    let activeIntervals = new Set();
    let nextId = 1;
    globalThis.setInterval = (fn) => {
      const id = nextId++;
      activeIntervals.add(id);
      return /** @type {any} */ (id);
    };
    globalThis.clearInterval = (id) => {
      activeIntervals.delete(id);
    };

    try {
      const guard = new AcrossToolsIdleGuard({
        thresholdMs: 5_000,
        now: () => now,
        documentRef: /** @type {any} */ (doc),
        windowRef: /** @type {any} */ (win)
      });
      guard.start({ onIdle: () => {} });
      assert.equal(doc.totalCount(), 4);
      assert.equal(win.count('scroll'), 1);
      assert.equal(activeIntervals.size, 1);

      // Duplicate start must not leak listeners or intervals
      guard.start({ onIdle: () => {} });
      assert.equal(doc.totalCount(), 4);
      assert.equal(win.count('scroll'), 1);
      assert.equal(activeIntervals.size, 1);

      // Start with missing options must not throw
      guard.start();
      assert.equal(activeIntervals.size, 1);

      guard.stop();
      guard.stop(); // idempotent
      assert.equal(doc.totalCount(), 0);
      assert.equal(win.count('scroll'), 0);
      assert.equal(activeIntervals.size, 0);

      // Missing documentRef/windowRef & invalid constructor options
      const headless = new AcrossToolsIdleGuard({
        thresholdMs: -10,
        now: /** @type {any} */ ('not-a-fn'),
        documentRef: /** @type {any} */ (null),
        windowRef: /** @type {any} */ (null)
      });
      assert.equal(headless.thresholdMs, ACROSS_TOOLS_IDLE_THRESHOLD_MS);
      headless.start({ onIdle: () => {} });
      headless.stop();
      assert.equal(activeIntervals.size, 0);
    } finally {
      globalThis.setInterval = origSetInterval;
      globalThis.clearInterval = origClearInterval;
    }
  });

  it('guards against non-finite clock readings during start, activity, and tick, and clears timer on fire', () => {
    const doc = createFakeEventTarget();
    const win = createFakeEventTarget();
    let now = Number.NaN;
    let idleCount = 0;
    const origSetInterval = globalThis.setInterval;
    const origClearInterval = globalThis.clearInterval;
    let tickFn = null;
    let clearedCount = 0;
    globalThis.setInterval = (fn) => {
      tickFn = fn;
      return /** @type {any} */ (42);
    };
    globalThis.clearInterval = () => {
      clearedCount++;
      tickFn = null;
    };

    try {
      const guard = new AcrossToolsIdleGuard({
        thresholdMs: 2_000,
        now: () => now,
        documentRef: /** @type {any} */ (doc),
        windowRef: /** @type {any} */ (win)
      });
      // Start when clock returns NaN
      guard.start({ onIdle: () => idleCount++ });
      tickFn();
      assert.equal(idleCount, 0, 'NaN now during start+tick must not fire idle');

      // First finite tick anchors _lastActivityAt
      now = 10_000;
      tickFn();
      assert.equal(idleCount, 0);

      // Regression: activity during a transient NaN clock reading must NOT corrupt _lastActivityAt
      now = Number.NaN;
      doc.emit('mousemove');
      now = 10_500;
      tickFn();
      assert.equal(idleCount, 0, 'Transient NaN activity must not trigger premature idle');

      // Advance past threshold -> fires once
      now = 12_000;
      tickFn();
      assert.equal(idleCount, 1);

      // Subsequent tick does not double-fire
      now = 99_000;
      tickFn();
      assert.equal(idleCount, 1);

      guard.stop();
      assert.equal(clearedCount, 1, 'Interval should be cleared on stop');
      // Activity after stop is ignored
      now = 100_000;
      doc.emit('keydown');
      assert.equal(idleCount, 1);
    } finally {
      globalThis.setInterval = origSetInterval;
      globalThis.clearInterval = origClearInterval;
    }
  });
});

describe('IdleChromeFacade edge guards', () => {
  function makeAdapter({ throwOnDestroy = false } = {}) {
    const calls = [];
    return {
      calls,
      setHandlers: (h) => calls.push(['setHandlers', h]),
      setIdle: (v) => calls.push(['setIdle', v]),
      setSuppressed: (v, o) => calls.push(['setSuppressed', v, o]),
      syncMuteVisual: (s) => calls.push(['syncMuteVisual', s]),
      isSheetOpen: () => true,
      openSheet: () => calls.push(['openSheet']),
      openMenu: () => calls.push(['openMenu']),
      isMenuOpen: () => true,
      releaseInactivePresentation: () => calls.push(['release']),
      destroy: () => {
        calls.push(['destroy']);
        if (throwOnDestroy) throw new Error('narrow destroy boom');
      }
    };
  }

  it('validates constructor options, handles null projection, and ignores post-destroy calls', () => {
    assert.throws(() => new IdleChromeFacade(/** @type {any} */ (null)), /requires/);
    assert.throws(() => new IdleChromeFacade(/** @type {any} */ ({ narrow: {} })), /requires/);

    const narrow = makeAdapter();
    const wide = makeAdapter();
    const mq = Object.assign(createFakeEventTarget(), { matches: false });
    const resizeTarget = createFakeEventTarget();

    const facade = new IdleChromeFacade({
      narrow,
      wide,
      matchMedia: () => /** @type {any} */ (mq),
      resizeTarget
    });

    assert.equal(facade.isNarrow(), false);
    assert.equal(facade.isSheetOpen(), true);
    assert.equal(facade.isSecondaryMenuOpen(), true);
    facade.openSecondaryMenu();
    assert.equal(wide.calls.some((c) => c[0] === 'openMenu'), true);

    // Switch to narrow via mq + breakpoint flip
    mq.matches = true;
    mq.emit('change');
    // Repeated same-state change is idempotent
    mq.emit('change');
    assert.equal(wide.calls.filter((c) => c[0] === 'release').length, 1);
    facade.openSecondaryMenu();
    assert.equal(narrow.calls.some((c) => c[0] === 'openSheet'), true);
    assert.equal(facade.isSecondaryMenuOpen(), true);

    // Null/partial projection does not throw
    facade.applyShellProjection(/** @type {any} */ (null));
    facade.applyShellProjection(/** @type {any} */ ({ narrow: { idle: true, suppressed: false } }));

    // Destroy removes listeners and blocks further mutations
    facade.destroy();
    assert.equal(mq.count('change'), 0);
    assert.equal(resizeTarget.count('resize'), 0);

    const nLen = narrow.calls.length;
    const wLen = wide.calls.length;
    facade.setHandlers({ onSound: () => {} });
    facade.applyShellProjection({
      narrow: { idle: true, suppressed: false },
      wide: { idle: true, suppressed: false }
    });
    facade.syncMuteVisual({ musicOn: false });
    facade.openSecondaryMenu();
    facade.destroy(); // idempotent
    assert.equal(narrow.calls.length, nLen);
    assert.equal(wide.calls.length, wLen);
  });

  it('still destroys wide adapter when narrow.destroy() throws', () => {
    const narrow = makeAdapter({ throwOnDestroy: true });
    const wide = makeAdapter();
    const facade = new IdleChromeFacade({
      narrow,
      wide,
      matchMedia: null,
      resizeTarget: null
    });
    assert.throws(() => facade.destroy(), /narrow destroy boom/);
    assert.equal(wide.calls.filter((c) => c[0] === 'destroy').length, 1);
  });

  it('clearAllStageClasses removes ALL narrow and wide stage classes dynamically', () => {
    const origDocument = globalThis.document;
    const removed = [];
    globalThis.document = /** @type {any} */ ({
      body: {
        classList: {
          remove: (...tokens) => removed.push(...tokens)
        }
      }
    });
    try {
      const facade = new IdleChromeFacade({
        narrow: makeAdapter(),
        wide: makeAdapter(),
        matchMedia: null,
        resizeTarget: null
      });
      facade.clearAllStageClasses();
      for (const cls of Object.values(NARROW_STAGE_CLASS)) {
        assert.equal(removed.includes(cls), true, `missing narrow class ${cls}`);
      }
      for (const cls of Object.values(WIDE_STAGE_CLASS)) {
        assert.equal(removed.includes(cls), true, `missing wide class ${cls}`);
      }
      facade.destroy();
    } finally {
      globalThis.document = origDocument;
    }
  });
});

describe('adaptiveNextPractice edge guards', () => {
  it('normalizes corrupt/array/prototype/null-minute state without turning null into 0', () => {
    assert.deepEqual(normalizeAdaptiveNextPracticeState(null), {
      lastOfferId: null,
      lastOfferTs: 0,
      lastLabel: null,
      lastMinutes: null,
      pendingSitMinutes: null
    });
    assert.deepEqual(normalizeAdaptiveNextPracticeState(['bad']), {
      lastOfferId: null,
      lastOfferTs: 0,
      lastLabel: null,
      lastMinutes: null,
      pendingSitMinutes: null
    });
    const normalized = normalizeAdaptiveNextPracticeState({
      lastOfferId: '__proto__',
      lastOfferTs: -50,
      lastLabel: 123,
      lastMinutes: null,
      pendingSitMinutes: ''
    });
    assert.equal(normalized.lastOfferId, null);
    assert.equal(normalized.lastOfferTs, 0);
    assert.equal(normalized.lastLabel, null);
    assert.equal(normalized.lastMinutes, null);
    assert.equal(normalized.pendingSitMinutes, null);

    // Boolean / zero / negative / NaN minutes also rejected
    for (const badMin of [false, true, 0, -10, Number.NaN, Infinity]) {
      const s = normalizeAdaptiveNextPracticeState({
        lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
        lastOfferTs: 1000,
        lastMinutes: badMin,
        pendingSitMinutes: badMin
      });
      assert.equal(s.lastMinutes, null);
      assert.equal(s.pendingSitMinutes, null);
    }
  });

  it('returns false from writeAdaptiveNextPracticeState on quota failure and keeps consume one-shot', () => {
    const origStorage = globalThis.localStorage;
    const key = 'test.adaptive-edge-guard.key';
    try {
      // Missing localStorage -> write returns false (regression: used to return true)
      globalThis.localStorage = /** @type {any} */ (undefined);
      assert.equal(writeAdaptiveNextPracticeState({ lastOfferTs: 123 }, key), false);

      // QuotaExceededError -> write returns false
      globalThis.localStorage = /** @type {any} */ (createMemoryStorage({ throwOnSet: true }));
      assert.equal(writeAdaptiveNextPracticeState({ lastOfferTs: 123 }, key), false);

      // Normal write -> returns true; queue & consume one-shot
      const mem = createMemoryStorage();
      globalThis.localStorage = /** @type {any} */ (mem);
      assert.equal(writeAdaptiveNextPracticeState({ lastOfferTs: 500 }, key), true);
      assert.equal(readAdaptiveNextPracticeState(key).lastOfferTs, 500);

      queueAdaptiveNextSitMinutes(15, key);
      assert.equal(consumeAdaptiveNextSitMinutes(key), 15);
      assert.equal(consumeAdaptiveNextSitMinutes(key), null);

      // Invalid minutes clears pending
      queueAdaptiveNextSitMinutes(-5, key);
      assert.equal(consumeAdaptiveNextSitMinutes(key), null);

      // Quota failure during clear still enforces one-shot via consumedPendingKeys
      queueAdaptiveNextSitMinutes(20, key);
      const rawBefore = mem.getItem(key);
      const readOnlyStorage = {
        getItem: (k) => (k === key ? rawBefore : null),
        setItem: () => {
          throw new DOMException('QuotaExceededError');
        }
      };
      globalThis.localStorage = /** @type {any} */ (readOnlyStorage);
      assert.equal(consumeAdaptiveNextSitMinutes(key), 20);
      assert.equal(consumeAdaptiveNextSitMinutes(key), null);

      // Re-queuing on writable storage resets consumedPendingKeys
      globalThis.localStorage = /** @type {any} */ (mem);
      queueAdaptiveNextSitMinutes(10, key);
      assert.equal(consumeAdaptiveNextSitMinutes(key), 10);
    } finally {
      globalThis.localStorage = origStorage;
    }
  });

  it('guards selectAdaptiveNextPractice & echoLastOffer against prototype keys, null input, and null minutes', () => {
    assert.equal(selectAdaptiveNextPractice(/** @type {any} */ (null)), null);

    // Prototype keys in lastOfferId must never be echoed
    for (const badId of ['__proto__', 'constructor', 'toString', 'not_a_practice']) {
      assert.equal(
        selectAdaptiveNextPractice({
          adaptationEnabled: true,
          reason: 'dismiss',
          catalog: { continueSlot: true, deskAnchor: true },
          lastOffer: { lastOfferId: badId, lastMinutes: 10 }
        }),
        null
      );
    }

    // Echoing with lastMinutes: null returns minutes: null (not 0)
    const echoed = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      reason: 'dismiss',
      catalog: { ground: true },
      lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.GROUND, lastMinutes: null }
    });
    assert.deepEqual(echoed, {
      practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.GROUND,
      minutes: null,
      invite: false
    });

    // Catalog gate rejections during echo
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'dismiss',
        catalog: { continueSlot: false },
        lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT }
      }),
      null
    );
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'dismiss',
        catalog: { ground: false },
        lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.GROUND }
      }),
      null
    );
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'dismiss',
        catalog: { sitWithQuestion: false },
        lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION }
      }),
      null
    );

    // ease + continueSlot with null sameDurationMinutes -> minutes: null (not 0)
    const easeCont = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      reason: 'pick',
      endLabel: 'ease',
      catalog: { continueSlot: true, sameDurationMinutes: null }
    });
    assert.deepEqual(easeCont, {
      practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT,
      minutes: null,
      invite: true
    });

    // tired with pauseFirst: false & no shorterMinutes -> null
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'pick',
        endLabel: 'tired',
        catalog: { pauseFirst: false, shorterMinutes: 0 }
      }),
      null
    );

    // restless with valid vs invalid sameDurationMinutes
    assert.deepEqual(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'pick',
        endLabel: 'restless',
        catalog: { sameDurationMinutes: 15 }
      }),
      { practiceId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION, minutes: 15, invite: false }
    );
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'pick',
        endLabel: 'restless',
        catalog: { sameDurationMinutes: 0 }
      }),
      null
    );

    // ease with no slot & no sameDurationMinutes -> null
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'pick',
        endLabel: 'ease',
        catalog: {}
      }),
      null
    );

    // Unknown endLabel falls back to echoLastOffer
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'pick',
        endLabel: /** @type {any} */ ('unknown'),
        catalog: {},
        lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST, lastMinutes: null }
      })?.practiceId,
      ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST
    );
  });

  it('guards isAdaptiveNextHourlyInviteUsed against non-finite now and future timestamps', () => {
    const state = {
      lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
      lastOfferTs: 100_000,
      lastLabel: 'ease'
    };
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, Number.NaN), false);
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, Infinity), false);
    // Regression: future lastOfferTs (clock regression / corrupted storage) must not lock out forever
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, 50_000), false);
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, 100_000), true);
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, 100_000 + ADAPTIVE_NEXT_HOURLY_MS - 1), true);
    assert.equal(isAdaptiveNextHourlyInviteUsed(state, 100_000 + ADAPTIVE_NEXT_HOURLY_MS), false);
  });

  it('maps every adaptiveNextCopyKey and falls back safely', () => {
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION), 'ADAPTIVE_NEXT_SHORTER');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT), 'ADAPTIVE_NEXT_CONTINUE');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST), 'ADAPTIVE_NEXT_PAUSE_FIRST');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.GROUND), 'ADAPTIVE_NEXT_GROUND');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION), 'ADAPTIVE_NEXT_SIT_QUESTION');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR), 'ADAPTIVE_NEXT_DESK_ANCHOR');
    assert.equal(adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION), 'ADAPTIVE_NEXT_SAME_DURATION');
    assert.equal(adaptiveNextCopyKey('unknown'), 'ADAPTIVE_NEXT_SAME_DURATION');
  });
});
