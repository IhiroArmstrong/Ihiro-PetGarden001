/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 8 — direct unit tests for
 * practiceDeepLinkMainAttach.js (UJ-14 我的练习分享与导入：导出 / 短链 / 撤销 /
 * 预览保存 / 深链，P1；盘点后新增 N-07 自定义练习分享与桌面深链 T119).
 *
 * The module wires the Web Sit deep-link host (?start=sit&min=N) to the live
 * product context in main.js and maps that context onto the shared
 * Sit-from-Idle chrome. These tests drive it with a fake ctx (no DOM, no Vite).
 */

import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import * as attachModule from './practiceDeepLinkMainAttach.js';
import {
  attachPracticeDeepLinkWebHost,
  productSitIdleOpts,
  handleSitClickWhenIdleChrome,
  takePracticeDeepLinkFocusMinutes
} from './practiceDeepLinkMainAttach.js';
import { handleSitClickWhenIdleChrome as sitClickDirect } from './sitClickWhenIdleChrome.js';
import {
  armPracticeDeepLinkFocusMinutes,
  peekPracticeDeepLinkFocusMinutes,
  takePracticeDeepLinkFocusMinutes as takeDirect
} from './practiceDeepLinkSessionMinutes.js';
import { PRACTICE_DEEP_LINK_TOAST_TESTID } from './practiceDeepLinkWebHost.js';

const STATES = Object.freeze({ IDLE: 'IDLE', FOCUSING: 'FOCUSING', CELEBRATE: 'CELEBRATE' });

/** Mutable fake product context; flags live in o so tests can flip them. */
function makeCtx(o = {}) {
  const calls = [];
  const rec = (name) => (...args) => {
    calls.push([name, ...args]);
  };
  const ctx = {
    o,
    calls,
    location: { search: o.search ?? '?product=1' },
    window: { __FT_APP_READY__: o.ready ?? true },
    STATES,
    stateManager: { state: o.state ?? STATES.IDLE },
    bootSessionChrome: {
      sessionUiGate: {
        completionPending: o.completionPending ?? false,
        resolveSitClickWhenIdle: (ext) => {
          calls.push(['resolveSitClickWhenIdle', ext]);
          return o.sitAction ?? 'start-arrival';
        }
      }
    },
    bootHonestyCompanion: {
      arrivalPractice: { isOpen: () => o.arrivalOpen ?? false },
      honestyCheckInUI: { hide: rec('honestyCheckInUI.hide') },
      companionModePicker: { getSelectedMode: () => o.mode ?? 'companion' }
    },
    isMicroRitualSitLatchActive: () => o.microRitualOpen ?? false,
    sessionEndFlow: { cancelPending: rec('cancelPending') },
    honestyBridge: o.noHonestyBridge ? undefined : { hide: rec('honestyBridge.hide') },
    startArrivalPracticeFromChrome: rec('startArrival'),
    requestBeginFocusWithMode: rec('beginFocus'),
    isSceneAnimOverlayBusy: () => o.overlayBusy ?? false,
    isWelcomeFirstPaintPlaying: () => o.welcomePlaying ?? false,
    coldStartGoalCardUI: o.noColdStartCard
      ? undefined
      : { isOpen: () => o.coldStartOpen ?? false },
    shouldDeferForColdStartGoal: o.noDeferFn ? undefined : () => o.deferColdStart ?? false,
    mindfulToast: {
      element: { dataset: {} },
      show: rec('toast')
    },
    t: (key) => 't:' + key,
    markAppReady: (win) => {
      calls.push(['markAppReady']);
      win.__FT_APP_READY__ = true;
    }
  };
  return ctx;
}

const names = (ctx) => ctx.calls.map((c) => c[0]);
const toasts = (ctx) => ctx.calls.filter((c) => c[0] === 'toast');

beforeEach(() => {
  takeDirect();
  mock.timers.enable({ apis: ['setInterval'] });
});

afterEach(() => {
  mock.timers.reset();
  takeDirect();
});

describe('module surface', () => {
  it('re-exports the shared Sit-from-Idle handler and the deep-link minutes taker', () => {
    assert.equal(handleSitClickWhenIdleChrome, sitClickDirect);
    assert.equal(takePracticeDeepLinkFocusMinutes, takeDirect);
    assert.deepEqual(Object.keys(attachModule).sort(), [
      'attachPracticeDeepLinkWebHost',
      'handleSitClickWhenIdleChrome',
      'productSitIdleOpts',
      'takePracticeDeepLinkFocusMinutes'
    ]);
  });
});

describe('productSitIdleOpts', () => {
  it('maps the live context onto Sit-from-Idle options', () => {
    const ctx = makeCtx({
      completionPending: true,
      arrivalOpen: true,
      state: STATES.FOCUSING,
      microRitualOpen: true
    });
    const opts = productSitIdleOpts(ctx);
    assert.equal(opts.completionPending, true);
    assert.equal(opts.arrivalOpen, true);
    assert.equal(opts.isFocusing, true);
    assert.equal(opts.microRitualOpen, true);
    for (const k of [
      'resolveSitClickWhenIdle',
      'cancelPending',
      'hideHonesty',
      'startArrival',
      'beginFocusWithSelectedMode'
    ]) {
      assert.equal(typeof opts[k], 'function', k);
    }
  });

  it('reports idle flags as false when nothing is open or focusing', () => {
    const opts = productSitIdleOpts(makeCtx());
    assert.equal(opts.completionPending, false);
    assert.equal(opts.arrivalOpen, false);
    assert.equal(opts.isFocusing, false);
    assert.equal(opts.microRitualOpen, false);
  });

  it('resolveSitClickWhenIdle forwards focusing + micro-ritual latch to the session gate', () => {
    const ctx = makeCtx({ sitAction: 'ignore' });
    const opts = productSitIdleOpts(ctx);
    assert.equal(opts.resolveSitClickWhenIdle({ isFocusing: true, microRitualOpen: false }), 'ignore');
    assert.deepEqual(ctx.calls.at(-1), [
      'resolveSitClickWhenIdle',
      { isFocusing: true, microRitualOpen: false }
    ]);
  });

  it('cancelPending / startArrival / beginFocusWithSelectedMode delegate to the context', () => {
    const ctx = makeCtx({ mode: 'quiet' });
    const opts = productSitIdleOpts(ctx);
    opts.cancelPending();
    opts.startArrival();
    opts.beginFocusWithSelectedMode();
    assert.deepEqual(ctx.calls, [['cancelPending'], ['startArrival'], ['beginFocus', 'quiet']]);
  });

  it('hideHonesty hides both the honesty bridge and the check-in UI', () => {
    const ctx = makeCtx();
    productSitIdleOpts(ctx).hideHonesty();
    assert.deepEqual(names(ctx), ['honestyBridge.hide', 'honestyCheckInUI.hide']);
  });

  it('hideHonesty tolerates a missing honesty bridge', () => {
    const ctx = makeCtx({ noHonestyBridge: true });
    assert.doesNotThrow(() => productSitIdleOpts(ctx).hideHonesty());
    assert.deepEqual(names(ctx), ['honestyCheckInUI.hide']);
  });
});

describe('handleSitClickWhenIdleChrome via productSitIdleOpts', () => {
  it('completion pending → returns false and touches nothing', () => {
    const ctx = makeCtx({ completionPending: true });
    assert.equal(handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)), false);
    assert.deepEqual(ctx.calls, []);
  });

  it('start-arrival → cancels pending, hides honesty, starts Arrival, returns false', () => {
    const ctx = makeCtx({ sitAction: 'start-arrival' });
    assert.equal(handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)), false);
    assert.deepEqual(names(ctx), [
      'cancelPending',
      'honestyBridge.hide',
      'honestyCheckInUI.hide',
      'resolveSitClickWhenIdle',
      'startArrival'
    ]);
    assert.deepEqual(ctx.calls[3][1], { isFocusing: false, microRitualOpen: false });
  });

  it('Arrival already open → stops after cleanup', () => {
    const ctx = makeCtx({ arrivalOpen: true });
    assert.equal(handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)), false);
    assert.ok(!names(ctx).includes('startArrival'));
    assert.ok(!names(ctx).includes('resolveSitClickWhenIdle'));
  });

  it('ignore → returns false without starting anything', () => {
    const ctx = makeCtx({ sitAction: 'ignore' });
    assert.equal(handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)), false);
    assert.ok(!names(ctx).includes('startArrival'));
    assert.ok(!names(ctx).includes('beginFocus'));
  });

  it('begin-focus action → begins focus with the selected companion mode and returns true', () => {
    const ctx = makeCtx({ sitAction: 'begin-focus', mode: 'silent' });
    assert.equal(handleSitClickWhenIdleChrome(productSitIdleOpts(ctx)), true);
    assert.deepEqual(ctx.calls.at(-1), ['beginFocus', 'silent']);
  });
});

describe('attachPracticeDeepLinkWebHost', () => {
  it('marks the app ready and returns the host handle', () => {
    const ctx = makeCtx({ ready: false });
    const host = attachPracticeDeepLinkWebHost(ctx);
    assert.equal(names(ctx)[0], 'markAppReady');
    assert.equal(ctx.window.__FT_APP_READY__, true);
    assert.equal(typeof host.noteReady, 'function');
    assert.equal(typeof host.tryApply, 'function');
    assert.equal(typeof host.dispose, 'function');
  });

  it('no deep link → ignore, no toast, no Arrival', () => {
    const ctx = makeCtx({ search: '?product=1' });
    const host = attachPracticeDeepLinkWebHost(ctx);
    assert.equal(host.tryApply(), 'ignore');
    assert.ok(!names(ctx).includes('toast'));
    assert.ok(!names(ctx).includes('startArrival'));
  });

  it('valid Sit link on idle home → starts Arrival and arms the link minutes', () => {
    const ctx = makeCtx({ search: '?product=1&start=sit&min=10' });
    attachPracticeDeepLinkWebHost(ctx);
    assert.ok(names(ctx).includes('startArrival'), names(ctx).join(','));
    assert.equal(peekPracticeDeepLinkFocusMinutes(), 10);
    assert.equal(takePracticeDeepLinkFocusMinutes(), 10);
    assert.equal(peekPracticeDeepLinkFocusMinutes(), null);
  });

  it('applied link is consumed once (idempotent re-apply)', () => {
    const ctx = makeCtx({ search: '?start=sit&min=5' });
    const host = attachPracticeDeepLinkWebHost(ctx);
    assert.equal(names(ctx).filter((n) => n === 'startArrival').length, 1);
    assert.equal(host.tryApply(), 'ignore');
    assert.equal(host.noteReady(), 'ignore');
    assert.equal(names(ctx).filter((n) => n === 'startArrival').length, 1);
  });

  it('Sit link whose gate says begin-focus → begins focus with selected mode', () => {
    const ctx = makeCtx({ search: '?start=sit&min=3', sitAction: 'begin-focus', mode: 'ambient' });
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(ctx.calls.filter((c) => c[0] === 'beginFocus'), [['beginFocus', 'ambient']]);
    assert.equal(peekPracticeDeepLinkFocusMinutes(), 3);
  });

  it('invalid minutes → discard toast tagged with the deep-link testid', () => {
    const ctx = makeCtx({ search: '?start=sit&min=7' });
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(toasts(ctx), [['toast', 't:PRACTICE_DEEP_LINK_DISCARD']]);
    assert.equal(ctx.mindfulToast.element.dataset.testid, PRACTICE_DEEP_LINK_TOAST_TESTID);
    assert.ok(!names(ctx).includes('startArrival'));
  });

  it('unsupported breath / unknown start → discard toast', () => {
    for (const search of ['?start=breath&min=1', '?start=dance&min=5']) {
      const ctx = makeCtx({ search });
      attachPracticeDeepLinkWebHost(ctx);
      assert.deepEqual(toasts(ctx), [['toast', 't:PRACTICE_DEEP_LINK_DISCARD']], search);
    }
  });

  it('checkout return takes priority → ignored silently', () => {
    const ctx = makeCtx({ search: '?tip=success&start=sit&min=5' });
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(toasts(ctx), []);
    assert.ok(!names(ctx).includes('startArrival'));
  });

  it('session focusing → already on Sit path, consumed quietly (no busy toast)', () => {
    const ctx = makeCtx({ search: '?start=sit&min=5', state: STATES.FOCUSING });
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(toasts(ctx), []);
    assert.ok(!names(ctx).includes('beginFocus'));
    assert.equal(peekPracticeDeepLinkFocusMinutes(), null);
  });

  it('overlay busy / completion pending / gate ignore / celebrate → busy toast', () => {
    for (const o of [
      { overlayBusy: true },
      { completionPending: true },
      { sitAction: 'ignore' },
      { state: STATES.CELEBRATE }
    ]) {
      const ctx = makeCtx({ search: '?start=sit&min=5', ...o });
      attachPracticeDeepLinkWebHost(ctx);
      assert.deepEqual(toasts(ctx), [['toast', 't:PRACTICE_DEEP_LINK_BUSY']], JSON.stringify(o));
    }
  });

  it('Arrival already open (already on Sit path) → consumed quietly', () => {
    const ctx = makeCtx({ search: '?start=sit&min=5', arrivalOpen: true });
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(toasts(ctx), []);
    assert.ok(!names(ctx).includes('startArrival'));
    assert.equal(peekPracticeDeepLinkFocusMinutes(), null);
  });

  it('cold-start deferrals (welcome paint / goal card / defer predicate) poll until clear, then apply', () => {
    for (const key of ['welcomePlaying', 'coldStartOpen', 'deferColdStart']) {
      const ctx = makeCtx({ search: '?start=sit&min=20', [key]: true });
      const host = attachPracticeDeepLinkWebHost(ctx);
      assert.ok(!names(ctx).includes('startArrival'), key);
      ctx.o[key] = false;
      mock.timers.tick(400);
      assert.ok(names(ctx).includes('startArrival'), key);
      assert.equal(peekPracticeDeepLinkFocusMinutes(), 20, key);
      host.dispose();
      takeDirect();
    }
  });

  it('missing optional cold-start hooks do not break attach', () => {
    const ctx = makeCtx({ search: '?start=sit&min=1', noColdStartCard: true, noDeferFn: true });
    attachPracticeDeepLinkWebHost(ctx);
    assert.ok(names(ctx).includes('startArrival'));
    assert.equal(peekPracticeDeepLinkFocusMinutes(), 1);
  });

  it('cold-start goal card object without isOpen does not defer', () => {
    const ctx = makeCtx({ search: '?start=sit&min=1' });
    ctx.coldStartGoalCardUI = {};
    attachPracticeDeepLinkWebHost(ctx);
    assert.ok(names(ctx).includes('startArrival'));
  });

  it('invalid link while UI not ready → discarded silently, no toast', () => {
    const ctx = makeCtx({ search: '?start=sit&min=7', ready: false });
    ctx.markAppReady = () => {
      ctx.calls.push(['markAppReady']);
    };
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(toasts(ctx), []);
  });

  it('valid Sit link applies once the app is marked ready by attach', () => {
    const ctx = makeCtx({ search: '?start=sit&min=5', ready: false });
    attachPracticeDeepLinkWebHost(ctx);
    assert.equal(ctx.window.__FT_APP_READY__, true);
    assert.ok(names(ctx).includes('startArrival'));
  });

  it('dispose stops a pending poll so the link never applies later', () => {
    const ctx = makeCtx({ search: '?start=sit&min=5', welcomePlaying: true });
    const host = attachPracticeDeepLinkWebHost(ctx);
    host.dispose();
    ctx.o.welcomePlaying = false;
    mock.timers.tick(2000);
    assert.ok(!names(ctx).includes('startArrival'));
  });

  it('armed minutes from a link are this-load only and cleared by take', () => {
    armPracticeDeepLinkFocusMinutes(3);
    assert.equal(takePracticeDeepLinkFocusMinutes(), 3);
    assert.equal(takePracticeDeepLinkFocusMinutes(), null);
  });
});
