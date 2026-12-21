/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PAUSE_CLOSE_MS,
  DEFAULT_RANGE_DEBOUNCE_MS,
  MOUTH_SHAPES,
  mapSpeakRangeToMouthShape,
  parseSpeakRangeLine,
  shouldAcceptRangeEvent
} from './yinLipSyncRange.js';
import {
  LIP_SYNC_ACTIVE_STAGE_CLASS,
  createYinLipSyncController,
  getYinLipSyncFramePaths
} from './yinLipSyncController.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

function createMockElement(tag, id = '') {
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    src: '',
    alt: '',
    decoding: '',
    draggable: true,
    textContent: '',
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
      if (child.parentNode && child.parentNode !== el) {
        child.parentNode.removeChild(child);
      }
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
  const baseImg = createMockElement('img');
  stage.appendChild(baseImg);
  const byId = new Map([['sprite-stage', stage]]);
  const documentObj = {
    head,
    documentElement: head,
    createElement(tag) {
      return createMockElement(tag);
    },
    getElementById(id) {
      if (byId.has(id)) return byId.get(id);
      return head.children.find((c) => c.id === id) || null;
    }
  };
  return { documentObj, stage, baseImg };
}

function createFakeTimers() {
  let nextId = 1;
  const pending = new Map();
  return {
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      pending.set(id, { fn, ms });
      return id;
    },
    clearTimeoutFn(id) {
      pending.delete(id);
    },
    pendingCount() {
      return pending.size;
    },
    flushAll() {
      const items = [...pending.entries()];
      pending.clear();
      for (const [, item] of items) item.fn();
    }
  };
}

describe('yinLipSyncRange pure helpers', () => {
  it('parses Knife 1 native IPC object, JSON line, RANGE line, and colon line', () => {
    assert.deepEqual(
      parseSpeakRangeLine({ command: 'speak', ok: true, phase: 'range', location: 5, length: 4, charCount: 24, elapsedMs: 120 }),
      { location: 5, length: 4, charCount: 24, elapsedMs: 120, text: null }
    );
    assert.deepEqual(
      parseSpeakRangeLine('{"phase":"range","location":2,"length":3,"charCount":10,"elapsedMs":80}'),
      { location: 2, length: 3, charCount: 10, elapsedMs: 80, text: null }
    );
    assert.deepEqual(
      parseSpeakRangeLine('RANGE 10 5 breath'),
      { location: 10, length: 5, charCount: null, elapsedMs: null, text: 'breath' }
    );
    assert.deepEqual(
      parseSpeakRangeLine('12:3'),
      { location: 12, length: 3, charCount: null, elapsedMs: null, text: null }
    );
    assert.equal(parseSpeakRangeLine({ phase: 'started', location: 0, length: 1 }), null);
    assert.equal(parseSpeakRangeLine({ ok: false, phase: 'range', location: 0, length: 1 }), null);
    assert.equal(parseSpeakRangeLine('invalid line'), null);
  });

  it('maps punctuation/empty to closed and alternates slight/half cleanly', () => {
    assert.equal(mapSpeakRangeToMouthShape({ location: 0, length: 1, text: '，' }), MOUTH_SHAPES.CLOSED);
    assert.equal(mapSpeakRangeToMouthShape({ location: 0, length: 0, text: 'a' }), MOUTH_SHAPES.CLOSED);
    const first = mapSpeakRangeToMouthShape({ location: 0, length: 5, text: 'hello' }, MOUTH_SHAPES.CLOSED);
    assert.equal(first, MOUTH_SHAPES.HALF);
    const second = mapSpeakRangeToMouthShape({ location: 6, length: 5, text: 'world' }, first);
    assert.equal(second, MOUTH_SHAPES.SLIGHT);
    const third = mapSpeakRangeToMouthShape({ location: 12, length: 1 }, second);
    assert.equal(third, MOUTH_SHAPES.HALF);
  });

  it('debounces range events around 95ms', () => {
    assert.equal(DEFAULT_RANGE_DEBOUNCE_MS, 95);
    assert.equal(shouldAcceptRangeEvent(1000, null), true);
    assert.equal(shouldAcceptRangeEvent(1050, 1000), false);
    assert.equal(shouldAcceptRangeEvent(1094, 1000), false);
    assert.equal(shouldAcceptRangeEvent(1095, 1000), true);
  });
});

describe('yinLipSyncController lifecycle & guards', () => {
  it('preloads 3 frames, drives mouth shapes on speaking+onRange, returns to closed after pause, and restores idle on done/error/idle/stop', () => {
    const { documentObj, stage } = createMockDom();
    const timers = createFakeTimers();
    let clock = 1000;
    const preloadedSrcs = [];
    class FakeImage {
      set src(v) { preloadedSrcs.push(v); }
    }
    let statusCb = null;
    let rangeCb = null;
    const bridge = {
      onStatus(cb) { statusCb = cb; return () => { statusCb = null; }; },
      onRange(cb) { rangeCb = cb; return () => { rangeCb = null; }; }
    };

    const ctrl = createYinLipSyncController({
      globalObj: { Image: FakeImage, matchMedia: () => ({ matches: false }) },
      documentObj,
      getBridge: () => bridge,
      now: () => clock,
      setTimeoutFn: timers.setTimeoutFn,
      clearTimeoutFn: timers.clearTimeoutFn
    }).start();

    const paths = getYinLipSyncFramePaths();
    assert.deepEqual(preloadedSrcs, [paths.closed, paths.slight, paths.half]);

    // Silent / not speaking: onRange must NOT mount or move overlay
    rangeCb({ phase: 'range', location: 0, length: 4 });
    assert.equal(ctrl.getState().mounted, false);
    assert.equal(stage.children.length, 1);

    // Enter speaking
    statusCb({ status: 'speaking' });
    assert.equal(ctrl.getState().speaking, true);
    assert.equal(ctrl.getState().mounted, true);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(stage.classList.contains(LIP_SYNC_ACTIVE_STAGE_CLASS), true);
    const overlay = stage.children.find((c) => c.getAttribute('data-yin-lip-sync') === 'true');
    assert.ok(overlay);
    assert.equal(overlay.src, paths.closed);

    // First range event opens mouth
    rangeCb({ phase: 'range', location: 0, length: 4 });
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    assert.equal(overlay.src, paths.half);
    // Pause-close timer + range-stall watchdog (cadence fallback re-arm).
    assert.equal(timers.pendingCount(), 2);
    assert.equal(ctrl.getState().cadenceActive, false);

    // Within 95ms debounce window -> ignored
    clock += 50;
    rangeCb({ phase: 'range', location: 5, length: 3 });
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);

    // After >=95ms -> accepted and alternates to slight
    clock += 50;
    rangeCb({ phase: 'range', location: 9, length: 3 });
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    assert.equal(overlay.src, paths.slight);

    // Pause >180ms (200ms) -> returns automatically to closed while still speaking
    assert.ok(DEFAULT_PAUSE_CLOSE_MS > 180);
    timers.flushAll();
    assert.equal(ctrl.getState().speaking, true);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(overlay.src, paths.closed);

    // End statuses immediately clean up and restore idle
    for (const endStatus of ['done', 'error', 'idle', 'stop']) {
      statusCb({ status: 'speaking' });
      assert.equal(ctrl.getState().mounted, true);
      statusCb({ status: endStatus });
      assert.equal(ctrl.getState().speaking, false);
      assert.equal(ctrl.getState().mounted, false);
      assert.equal(stage.classList.contains(LIP_SYNC_ACTIVE_STAGE_CLASS), false);
      assert.equal(timers.pendingCount(), 0);
    }

    ctrl.dispose();
    assert.equal(statusCb, null);
    assert.equal(rangeCb, null);
  });

  it('honors prefers-reduced-motion: reduce by holding static closed.png with no mouth switching', () => {
    const { documentObj, stage } = createMockDom();
    const timers = createFakeTimers();
    let statusCb = null;
    let rangeCb = null;
    const ctrl = createYinLipSyncController({
      globalObj: { matchMedia: () => ({ matches: true }) },
      documentObj,
      getBridge: () => ({
        onStatus(cb) { statusCb = cb; return () => {}; },
        onRange(cb) { rangeCb = cb; return () => {}; }
      }),
      preload: false,
      setTimeoutFn: timers.setTimeoutFn,
      clearTimeoutFn: timers.clearTimeoutFn
    }).start();

    statusCb({ status: 'speaking' });
    rangeCb({ phase: 'range', location: 0, length: 5, text: 'hello' });
    assert.equal(ctrl.getState().reducedMotion, true);
    assert.equal(ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(timers.pendingCount(), 0);
    const overlay = stage.children.find((c) => c.getAttribute('data-yin-lip-sync') === 'true');
    assert.equal(overlay.src, getYinLipSyncFramePaths().closed);
    ctrl.dispose();
  });

  it('gracefully degrades without throwing when bridge or onRange is absent', () => {
    const { documentObj } = createMockDom();
    // Missing bridge entirely (web runtime)
    const webCtrl = createYinLipSyncController({
      documentObj,
      getBridge: () => null,
      preload: false
    }).start();
    assert.equal(webCtrl.getState().hasBridge, false);
    assert.equal(webCtrl.getState().hasRangeChannel, false);
    webCtrl.dispose();

    // Bridge has onStatus only (before Knife 1 merges)
    let statusCb = null;
    const partialCtrl = createYinLipSyncController({
      documentObj,
      getBridge: () => ({ onStatus(cb) { statusCb = cb; return () => {}; } }),
      preload: false
    }).start();
    assert.equal(partialCtrl.getState().hasBridge, true);
    assert.equal(partialCtrl.getState().hasRangeChannel, false);
    statusCb({ status: 'speaking' });
    assert.equal(partialCtrl.getState().speaking, true);
    assert.equal(partialCtrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    statusCb({ status: 'done' });
    assert.equal(partialCtrl.getState().mounted, false);
    partialCtrl.dispose();
  });

  it('is wired from index.html via yinLipSyncBootstrap.js', () => {
    const html = readFileSync(join(__dirname, '../../index.html'), 'utf8');
    assert.match(html, /src="\/src\/character\/yinLipSyncBootstrap\.js"/);
  });
});
