/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Universal lip-sync fallback: active systemTtsBridge lifecycle + no-onRange cadence.

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  speakSystemTts,
  stopSystemTts,
  subscribeSystemTtsLifecycle,
  resetSystemTtsLifecycleForTests
} from '../core/systemTtsBridge.js';
import { MOUTH_SHAPES } from './yinLipSyncRange.js';
import { createYinLipSyncController } from './yinLipSyncController.js';

function createMockElement(tag, id = '') {
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    src: '',
    style: { cssText: '' },
    parentNode: null,
    children: [],
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    appendChild(child) {
      if (child.parentNode && child.parentNode !== el) child.parentNode.removeChild(child);
      if (!el.children.includes(child)) el.children.push(child);
      child.parentNode = el;
      return child;
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx >= 0) el.children.splice(idx, 1);
      if (child.parentNode === el) child.parentNode = null;
      return child;
    }
  };
  return el;
}

function createMockDom() {
  const head = createMockElement('head');
  const stage = createMockElement('div', 'sprite-stage');
  stage.appendChild(createMockElement('img'));
  const documentObj = {
    head,
    documentElement: head,
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => (id === 'sprite-stage' ? stage : null)
  };
  return { documentObj, stage };
}

function createClock() {
  let t = 0;
  let nextId = 1;
  const pending = new Map();
  return {
    now: () => t,
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      pending.set(id, { fn, at: t + ms });
      return id;
    },
    clearTimeoutFn(id) { pending.delete(id); },
    pendingCount: () => pending.size,
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let pick = null;
        for (const [id, item] of pending) {
          if (item.at <= end && (!pick || item.at < pick[1].at)) pick = [id, item];
        }
        if (!pick) break;
        pending.delete(pick[0]);
        t = Math.max(t, pick[1].at);
        pick[1].fn();
      }
      t = end;
    }
  };
}

function createBridgeHarness() {
  let statusCb = null;
  let rangeCb = null;
  const pendingSpeaks = [];
  const bridge = {
    onStatus(cb) { statusCb = cb; return () => { statusCb = null; }; },
    onRange(cb) { rangeCb = cb; return () => { rangeCb = null; }; },
    stop: async () => ({}),
    speak: () => new Promise((resolve) => pendingSpeaks.push(resolve))
  };
  return {
    bridge,
    globalObj: { desktopShell: { isDesktop: true, systemTts: bridge }, matchMedia: () => ({ matches: false }) },
    status: (s) => statusCb?.(s),
    range: (r) => rangeCb?.(r),
    resolveSpeak: (result) => pendingSpeaks.shift()?.(result),
    pendingSpeaks
  };
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function setup({ reduced = false, web = null } = {}) {
  const harness = createBridgeHarness();
  const { documentObj, stage } = createMockDom();
  const clock = createClock();
  const globalObj = web ?? harness.globalObj;
  if (reduced) globalObj.matchMedia = () => ({ matches: true });
  const ctrl = createYinLipSyncController({
    globalObj,
    documentObj,
    getBridge: () => (web ? null : harness.bridge),
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    preload: false
  }).start();
  return { ctrl, stage, clock, harness, globalObj };
}

beforeEach(() => resetSystemTtsLifecycleForTests());

describe('yin lip sync universal fallback', () => {
  it('1. active lifecycle drives speaking and accepts onRange when bridge speaking is missed', () => {
    const { ctrl, harness } = setup();
    speakSystemTts({ text: 'Welcome back', globalObj: harness.globalObj });
    assert.equal(ctrl.getState().speaking, true);
    assert.equal(ctrl.getState().mounted, true);
    assert.equal(ctrl.getState().lifecycleActive, true);
    harness.range({ phase: 'range', location: 0, length: 4 });
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    ctrl.dispose();
  });

  it('2. speaking without onRange starts slight/half cadence after ~380ms', () => {
    const { ctrl, harness, clock } = setup();
    speakSystemTts({ text: 'Welcome back', globalObj: harness.globalObj });
    clock.advance(379);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    clock.advance(1);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    assert.equal(ctrl.getState().cadenceActive, true);
    clock.advance(210);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    clock.advance(210);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    ctrl.dispose();
  });

  it('3. genuine onRange stops cadence and yields to word-level driving; stall resumes it', () => {
    const { ctrl, harness, clock } = setup();
    speakSystemTts({ text: 'Welcome back', globalObj: harness.globalObj });
    clock.advance(380);
    clock.advance(210);
    assert.equal(ctrl.getState().cadenceActive, true);
    const beforeRange = ctrl.getState().mouthShape;
    harness.range({ phase: 'range', location: 0, length: 4 });
    assert.equal(ctrl.getState().cadenceActive, false);
    const afterFirst = ctrl.getState().mouthShape;
    assert.notEqual(afterFirst, MOUTH_SHAPES.CLOSED);
    assert.notEqual(afterFirst, beforeRange, 'word-level range drives the shape');
    clock.advance(150);
    harness.range({ phase: 'range', location: 5, length: 4 });
    assert.notEqual(ctrl.getState().mouthShape, afterFirst, 'next word alternates');
    assert.equal(ctrl.getState().cadenceActive, false);
    clock.advance(900);
    assert.equal(ctrl.getState().cadenceActive, true);
    assert.equal(ctrl.getState().speaking, true);
    ctrl.dispose();
  });

  it('4. done / stop / error clear timers and unmount; stale end of preempted line keeps the new one', async () => {
    const { ctrl, harness, clock, stage } = setup();
    speakSystemTts({ text: 'first line', globalObj: harness.globalObj });
    await flush();
    clock.advance(400);
    assert.equal(ctrl.getState().cadenceActive, true);

    speakSystemTts({ text: 'second line', globalObj: harness.globalObj });
    await flush();
    assert.equal(ctrl.getState().speaking, true);
    assert.equal(ctrl.getState().cadenceActive, false);
    harness.status({ status: 'done' });
    assert.equal(ctrl.getState().speaking, true, 'stale bridge done must not kill new line');
    harness.resolveSpeak({ ok: false, superseded: true });
    await flush();
    assert.equal(ctrl.getState().speaking, true);

    harness.status({ status: 'speaking' });
    harness.status({ status: 'done' });
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(ctrl.getState().mounted, false);
    assert.equal(clock.pendingCount(), 0);

    speakSystemTts({ text: 'third', globalObj: harness.globalObj });
    await flush();
    harness.resolveSpeak({ ok: false, superseded: true });
    await flush();
    clock.advance(600);
    assert.equal(ctrl.getState().speaking, true);
    harness.resolveSpeak({ ok: true });
    await flush();
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(clock.pendingCount(), 0);

    speakSystemTts({ text: 'fourth', globalObj: harness.globalObj });
    clock.advance(600);
    assert.equal(ctrl.getState().cadenceActive, true);
    stopSystemTts(harness.globalObj);
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(ctrl.getState().mounted, false);
    assert.equal(clock.pendingCount(), 0);

    speakSystemTts({ text: 'fifth', globalObj: harness.globalObj });
    await flush();
    harness.resolveSpeak({ ok: false, superseded: true });
    await flush();
    clock.advance(600);
    harness.resolveSpeak({ ok: false });
    await flush();
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(clock.pendingCount(), 0);
    assert.equal(stage.children.filter((c) => c.getAttribute('data-yin-lip-sync') === 'true').length, 0);

    speakSystemTts({ text: 'sixth', globalObj: harness.globalObj });
    clock.advance(600);
    ctrl.dispose();
    assert.equal(clock.pendingCount(), 0);
    assert.equal(ctrl.getState().mounted, false);
  });

  it('5. Web speechSynthesis fallback drives start, cadence and end cleanup', () => {
    const spoken = [];
    class Utterance {
      constructor(text) { this.text = text; }
    }
    const web = {
      matchMedia: () => ({ matches: false }),
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: {
        cancel() {},
        speak(u) { spoken.push(u); }
      }
    };
    const { ctrl, clock } = setup({ web });
    assert.equal(speakSystemTts({ text: 'hello web', globalObj: web }), true);
    assert.equal(spoken.length, 1);
    assert.equal(ctrl.getState().speaking, true);
    clock.advance(380);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    clock.advance(210);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    spoken[0].onend();
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(ctrl.getState().mounted, false);
    assert.equal(clock.pendingCount(), 0);

    speakSystemTts({ text: 'again', globalObj: web });
    clock.advance(400);
    spoken[1].onerror();
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(clock.pendingCount(), 0);

    speakSystemTts({ text: 'stop me', globalObj: web });
    clock.advance(400);
    stopSystemTts(web);
    assert.equal(ctrl.getState().speaking, false);
    assert.equal(clock.pendingCount(), 0);
    spoken[2].onend();
    assert.equal(ctrl.getState().speaking, false);
    ctrl.dispose();
  });

  it('6. prefers-reduced-motion keeps fixed closed frame with no cadence flicker', () => {
    const { ctrl, harness, clock, stage } = setup({ reduced: true });
    speakSystemTts({ text: 'Welcome back', globalObj: harness.globalObj });
    assert.equal(ctrl.getState().speaking, true);
    clock.advance(2000);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(ctrl.getState().cadenceActive, false);
    assert.equal(clock.pendingCount(), 0);
    harness.range({ phase: 'range', location: 0, length: 4 });
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    const overlay = stage.children.find((c) => c.getAttribute('data-yin-lip-sync') === 'true');
    assert.match(overlay.src, /closed\.png$/);
    ctrl.dispose();
  });

  it('lifecycle listeners receive monotonic ids and unsubscribe cleanly', () => {
    const events = [];
    const unsub = subscribeSystemTtsLifecycle((e) => events.push(e.type + ':' + e.utteranceId + ':' + e.source));
    const h = createBridgeHarness();
    speakSystemTts({ text: 'a', globalObj: h.globalObj });
    speakSystemTts({ text: 'b', globalObj: h.globalObj });
    stopSystemTts(h.globalObj);
    unsub();
    speakSystemTts({ text: 'c', globalObj: h.globalObj });
    assert.deepEqual(events, [
      'speaking:1:electron',
      'stopped:1:electron',
      'speaking:2:electron',
      'stopped:2:electron'
    ]);
  });
});
