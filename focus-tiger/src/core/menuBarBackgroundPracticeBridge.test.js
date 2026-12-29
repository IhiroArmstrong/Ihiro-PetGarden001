/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  attachMenuBarBackgroundPracticeBridge,
  createMenuBarBackgroundPracticeTimer,
  isForegroundPracticeBusy,
  recordBackgroundPracticeInLedger
} from './menuBarBackgroundPracticeBridge.js';
import {
  isOfficeGlobalMuteEnabled,
  setOfficeGlobalMuteEnabled
} from './yinSpeaksWithYouPreference.js';

describe('T148-K2: background practice timer (wall clock, pause aware)', () => {
  it('counts down from a deadline and completes once', () => {
    let t = 0;
    const timer = createMenuBarBackgroundPracticeTimer({ now: () => t });
    assert.equal(timer.start('sit', 3).ok, true);
    assert.equal(timer.start('sit', 3).ok, false);
    t = 28_000;
    assert.equal(timer.snapshot().remainingSec, 152);
    timer.pause();
    t = 60_000;
    assert.equal(timer.snapshot().remainingSec, 152);
    assert.equal(timer.snapshot().paused, true);
    assert.equal(timer.tick(), null);
    timer.resume();
    t = 60_000 + 152_000;
    const done = timer.tick();
    assert.equal(done.completed, true);
    assert.equal(done.recordMinutes, 3);
    assert.equal(timer.isActive(), false);
    assert.equal(timer.tick(), null);
  });

  it('records whole elapsed minutes on quiet end only after one minute', () => {
    let t = 0;
    const timer = createMenuBarBackgroundPracticeTimer({ now: () => t });
    timer.start('breathing', 5);
    t = 30_000;
    assert.equal(timer.endQuietly().recordMinutes, 0);
    timer.start('grounding', 10);
    t = 30_000 + 150_000;
    const end = timer.endQuietly();
    assert.equal(end.recordMinutes, 2);
    assert.equal(end.mode, 'grounding');
    assert.equal(timer.start('confide', 3).ok, false);
    assert.equal(timer.start('sit', 4).ok, false);
  });
});

describe('T148-K2: single ledger + foreground guard', () => {
  it('writes into the existing DailyCompletionStore instance and marks practice days', () => {
    const calls = [];
    const win = {
      __dailyCompletionStore: { recordCompletion: (m) => (calls.push(['daily', m]), { durationMinutes: m }) },
      __practiceDaysStore: { markToday: (m) => calls.push(['days', m]) }
    };
    assert.equal(recordBackgroundPracticeInLedger(win, 3, 'sit'), true);
    assert.deepEqual(calls, [['daily', 3], ['days', 3]]);
    assert.equal(recordBackgroundPracticeInLedger(win, 0, 'sit'), false);
    assert.equal(recordBackgroundPracticeInLedger({}, 3, 'sit'), false);
  });

  it('detects a running in-window practice', () => {
    assert.equal(isForegroundPracticeBusy({}), false);
    assert.equal(isForegroundPracticeBusy({ __arrivalPractice: { isOpen: () => true } }), true);
    assert.equal(isForegroundPracticeBusy({ __microRitualUI: { isOpen: () => true } }), true);
    assert.equal(isForegroundPracticeBusy({ document: { querySelector: (s) => (s === '[data-focusing="1"]' ? {} : null) } }), true);
  });
});

function fakeShell() {
  const s = { commands: null, mute: null, states: [], mutes: [], readyCalls: 0 };
  s.onCommand = (cb) => ((s.commands = cb), () => {});
  s.onMuteChanged = (cb) => ((s.mute = cb), () => {});
  s.reportState = (p) => s.states.push(p);
  s.reportMute = (m) => s.mutes.push(m);
  s.ready = () => (s.readyCalls += 1);
  return s;
}

describe('T148-K2: renderer bridge commands and T139 mute sync', () => {
  it('starts, refuses to clobber a foreground session, and records completion', () => {
    let t = 0;
    let tickFn = null;
    const shell = fakeShell();
    const ledger = [];
    const win = {
      setInterval: (fn) => ((tickFn = fn), 1),
      clearInterval: () => (tickFn = null),
      __dailyCompletionStore: { recordCompletion: (m) => (ledger.push(m), { durationMinutes: m }) },
      __arrivalPractice: { isOpen: () => false }
    };
    const detach = attachMenuBarBackgroundPracticeBridge({ win, shell, now: () => t });
    assert.equal(shell.readyCalls, 1);

    win.__arrivalPractice.isOpen = () => true;
    shell.commands({ type: 'start', mode: 'sit', durationMinutes: 2 });
    assert.equal(shell.states.at(-1).busy, true);
    assert.equal(shell.states.at(-1).active, false);
    assert.deepEqual(ledger, []);

    win.__arrivalPractice.isOpen = () => false;
    shell.commands({ type: 'start', mode: 'breathing', durationMinutes: 2 });
    assert.equal(shell.states.at(-1).active, true);
    assert.equal(shell.states.at(-1).mode, 'breathing');
    shell.commands({ type: 'pause' });
    assert.equal(shell.states.at(-1).paused, true);
    shell.commands({ type: 'resume' });
    t = 120_000;
    tickFn();
    assert.deepEqual(ledger, [2]);
    assert.equal(shell.states.at(-1).active, false);
    assert.equal(shell.states.at(-1).reason, 'completed');
    detach();
  });

  it('syncs popover mute into T139 and reports in-app mute changes without echoing', () => {
    setOfficeGlobalMuteEnabled(false);
    const shell = fakeShell();
    const win = { setInterval: () => 1, clearInterval: () => {} };
    const detach = attachMenuBarBackgroundPracticeBridge({ win, shell });
    assert.deepEqual(shell.mutes, [false]);

    shell.mute({ muted: true });
    assert.equal(isOfficeGlobalMuteEnabled(), true);
    assert.deepEqual(shell.mutes, [false, true]);

    // Same value again: no duplicate report (no echo loop).
    shell.mute({ muted: true });
    assert.deepEqual(shell.mutes, [false, true]);

    // In-app T139 toggle flows back to the popover.
    setOfficeGlobalMuteEnabled(false);
    assert.deepEqual(shell.mutes, [false, true, false]);
    detach();
    setOfficeGlobalMuteEnabled(true);
    assert.deepEqual(shell.mutes, [false, true, false]);
    setOfficeGlobalMuteEnabled(false);
  });
});
