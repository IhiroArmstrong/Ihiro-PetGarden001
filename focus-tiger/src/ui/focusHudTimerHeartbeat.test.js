/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FOCUS_HUD_TIMER_HEARTBEAT_MS,
  formatFocusHudHeartbeatTime,
  isFocusHudTimerHeartbeatActive,
  stopFocusHudTimerHeartbeat,
  syncFocusHudTimerHeartbeat
} from './focusHudTimerHeartbeat.js';

function makeClock() {
  let nowMs = 0;
  let nextId = 1;
  const timers = new Map();
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  globalThis.setInterval = (fn, ms) => {
    const id = nextId++;
    timers.set(id, { fn, ms: Number(ms) || 0, next: nowMs + (Number(ms) || 0) });
    return id;
  };
  globalThis.clearInterval = (id) => {
    timers.delete(id);
  };
  return {
    advance(ms) {
      const end = nowMs + ms;
      for (;;) {
        let pick = null;
        for (const [id, tmr] of timers) {
          if (tmr.next <= end && (pick == null || tmr.next < pick.tmr.next)) {
            pick = { id, tmr };
          }
        }
        if (!pick) break;
        nowMs = pick.tmr.next;
        pick.tmr.next += pick.tmr.ms || 1;
        pick.tmr.fn();
      }
      nowMs = end;
    },
    pending: () => timers.size,
    restore() {
      globalThis.setInterval = realSetInterval;
      globalThis.clearInterval = realClearInterval;
    }
  };
}

function makeSession() {
  return {
    state: 'IDLE',
    startedAt: 0,
    elapsedBase: 0,
    paused: false,
    running: false,
    wallMs: 0
  };
}

function bind(session, timeEl, root) {
  return {
    focusing:
      session.state === 'FOCUSING' && session.running === true,
    root,
    getState: () => session.state,
    getElapsedSeconds: () => {
      if (!session.running && !session.paused) return 0;
      if (session.paused) return session.elapsedBase;
      return session.elapsedBase + (session.wallMs - session.startedAt) / 1000;
    },
    isPaused: () => session.paused === true,
    isRunning: () => session.running === true
  };
}

test('format matches FocusHUD MM:SS and H:MM:SS', () => {
  assert.equal(formatFocusHudHeartbeatTime(0), '00:00');
  assert.equal(formatFocusHudHeartbeatTime(1.9), '00:01');
  assert.equal(formatFocusHudHeartbeatTime(65), '01:05');
  assert.equal(formatFocusHudHeartbeatTime(3661), '1:01:01');
});

test('while Focusing and rAF is stalled, heartbeat advances #hud-time past 00:00', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:00' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    session.startedAt = 0;
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    assert.equal(isFocusHudTimerHeartbeatActive(), true);
    assert.equal(timeEl.textContent, '00:00');
    // No rAF ticks at all: only wall clock + interval.
    session.wallMs = 1500;
    clock.advance(1500);
    assert.notEqual(timeEl.textContent, '00:00');
    assert.equal(timeEl.textContent, '00:01');
    session.wallMs = 3200;
    clock.advance(1700);
    assert.equal(timeEl.textContent, '00:03');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('leaving Focusing clears the interval and does not write stale time', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:00' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    session.wallMs = 2000;
    clock.advance(2000);
    assert.equal(timeEl.textContent, '00:02');

    session.state = 'IDLE';
    session.running = false;
    timeEl.textContent = '00:00';
    clock.advance(2000);
    assert.equal(isFocusHudTimerHeartbeatActive(), false);
    assert.equal(clock.pending(), 0);
    assert.equal(timeEl.textContent, '00:00');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('render outside Focusing stops the heartbeat immediately', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:04' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    assert.equal(clock.pending(), 1);
    session.state = 'CELEBRATE';
    syncFocusHudTimerHeartbeat({
      ...bind(session, timeEl, root),
      focusing: false
    });
    assert.equal(isFocusHudTimerHeartbeatActive(), false);
    assert.equal(clock.pending(), 0);
    timeEl.textContent = '00:00';
    session.wallMs = 5000;
    clock.advance(5000);
    assert.equal(timeEl.textContent, '00:00');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('pause clears the interval and does not keep advancing', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:00' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    session.wallMs = 2000;
    clock.advance(2000);
    assert.equal(timeEl.textContent, '00:02');

    session.paused = true;
    session.running = false;
    session.elapsedBase = 2;
    clock.advance(3000);
    assert.equal(isFocusHudTimerHeartbeatActive(), false);
    assert.equal(clock.pending(), 0);
    assert.equal(timeEl.textContent, '00:02');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('dispose clears the interval (no leaked timers)', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:00' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    assert.equal(clock.pending(), 1);
    stopFocusHudTimerHeartbeat();
    assert.equal(isFocusHudTimerHeartbeatActive(), false);
    assert.equal(clock.pending(), 0);
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('healthy rAF renders do not start duplicate intervals or rewrite the same text', () => {
  const clock = makeClock();
  let writes = 0;
  let value = '00:00';
  const timeEl = {
    get textContent() {
      return value;
    },
    set textContent(v) {
      writes += 1;
      value = v;
    }
  };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? timeEl : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    for (let i = 0; i < 5; i++) {
      syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    }
    assert.equal(clock.pending(), 1);
    // rAF already painted the current second.
    session.wallMs = 1000;
    timeEl.textContent = '00:01';
    writes = 0;
    clock.advance(FOCUS_HUD_TIMER_HEARTBEAT_MS);
    assert.equal(timeEl.textContent, '00:01');
    assert.equal(writes, 0);
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('locale rebuild replaces #hud-time; heartbeat writes the live node', () => {
  const clock = makeClock();
  let current = { textContent: '00:00' };
  const root = { querySelector: (sel) => (sel === '#hud-time' ? current : null) };
  const session = makeSession();
  try {
    session.state = 'FOCUSING';
    session.running = true;
    syncFocusHudTimerHeartbeat(bind(session, current, root));
    const old = current;
    current = { textContent: '00:00' };
    session.wallMs = 2000;
    clock.advance(2000);
    assert.equal(current.textContent, '00:02');
    assert.equal(old.textContent, '00:00');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
  }
});

test('Idle render remembers the session; #btn-focus Rise arms heartbeat while rAF is stalled', () => {
  const clock = makeClock();
  const timeEl = { textContent: '00:00', setAttribute() {} };
  const stateEl = { textContent: 'Calm' };
  const wrap = { dataset: {} };
  const root = {
    querySelector: (sel) => {
      if (sel === '#hud-time') return timeEl;
      if (sel === '#hud-state') return stateEl;
      if (sel === '.ft-hud') return wrap;
      return null;
    }
  };
  const session = makeSession();
  const btn = { textContent: 'Sit with Yin' };
  const prevDocument = globalThis.document;
  const prevMO = globalThis.MutationObserver;
  let notify = null;
  globalThis.document = { getElementById: (id) => (id === 'btn-focus' ? btn : null) };
  globalThis.MutationObserver = class {
    constructor(cb) {
      notify = cb;
    }
    observe() {}
    disconnect() {}
  };
  try {
    syncFocusHudTimerHeartbeat(bind(session, timeEl, root));
    assert.equal(isFocusHudTimerHeartbeatActive(), false);
    assert.equal(typeof notify, 'function');

    session.state = 'FOCUSING';
    session.running = true;
    session.startedAt = 0;
    session.wallMs = 0;
    btn.textContent = 'Rise';
    notify();
    assert.equal(isFocusHudTimerHeartbeatActive(), true);
    assert.match(stateEl.textContent, /Focusing|专注/i);
    assert.equal(wrap.dataset.sittingPicture, '1');

    session.wallMs = 1800;
    clock.advance(1500);
    assert.equal(timeEl.textContent, '00:01');
  } finally {
    stopFocusHudTimerHeartbeat();
    clock.restore();
    globalThis.document = prevDocument;
    globalThis.MutationObserver = prevMO;
  }
});
