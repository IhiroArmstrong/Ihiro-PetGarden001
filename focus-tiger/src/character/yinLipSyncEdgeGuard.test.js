/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for Yin's 3-frame lip-sync overlay:
 * yinLipSyncRange.js, yinLipSyncController.js, yinLipSyncBootstrap.js.
 * Pure node:test, no DOM library, no timers of the real clock.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOUTH_SHAPES,
  mapSpeakRangeToMouthShape,
  parseSpeakRangeLine,
  shouldAcceptRangeEvent
} from './yinLipSyncRange.js';
import {
  createYinLipSyncController,
  initYinLipSync,
  resetYinLipSyncSingletonForTests,
  isReducedMotionPreferred
} from './yinLipSyncController.js';

function createMockElement(tag, id = '') {
  const attrs = new Map();
  const classes = new Set();
  return {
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
      if (child.parentNode && child.parentNode !== this) child.parentNode.removeChild(child);
      if (!this.children.includes(child)) this.children.push(child);
      child.parentNode = this;
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
      if (child.parentNode === this) child.parentNode = null;
      return child;
    }
  };
}

function createMockDom() {
  const head = createMockElement('head');
  const stage = createMockElement('div', 'sprite-stage');
  stage.appendChild(createMockElement('img'));
  const documentObj = {
    head,
    documentElement: head,
    createElement: (tag) => createMockElement(tag),
    getElementById(id) {
      if (id === 'sprite-stage') return stage;
      return head.children.find((c) => c.id === id) || null;
    }
  };
  return { documentObj, stage };
}

/** Virtual clock with ordered timers so cadence chains can be advanced deterministically. */
function createClock() {
  let now = 0;
  let nextId = 1;
  const pending = new Map();
  return {
    now: () => now,
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      pending.set(id, { fn, at: now + Math.max(0, Number(ms) || 0) });
      return id;
    },
    clearTimeoutFn(id) { pending.delete(id); },
    pendingCount: () => pending.size,
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let pick = null;
        for (const entry of pending) {
          if (entry[1].at <= end && (!pick || entry[1].at < pick[1].at)) pick = entry;
        }
        if (!pick) break;
        now = pick[1].at;
        pending.delete(pick[0]);
        pick[1].fn();
      }
      now = end;
    }
  };
}

function createBridge({ throwOnSubscribe = false, noUnsub = false } = {}) {
  const status = [];
  const range = [];
  const sub = (list) => (cb) => {
    if (throwOnSubscribe) throw new Error('subscribe failed');
    list.push(cb);
    if (noUnsub) return undefined;
    return () => {
      const i = list.indexOf(cb);
      if (i >= 0) list.splice(i, 1);
    };
  };
  return {
    status,
    range,
    onStatus: sub(status),
    onRange: sub(range),
    emitStatus: (p) => [...status].forEach((cb) => cb(p)),
    emitRange: (p) => [...range].forEach((cb) => cb(p))
  };
}

function setup(opts = {}) {
  const clock = createClock();
  const dom = createMockDom();
  const bridge = opts.bridge === undefined ? createBridge(opts.bridgeOpts) : opts.bridge;
  const life = [];
  const ctl = createYinLipSyncController({
    globalObj: {},
    documentObj: opts.documentObj === undefined ? dom.documentObj : opts.documentObj,
    getBridge: () => bridge,
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    isReducedMotion: () => Boolean(opts.reducedMotion),
    subscribeLifecycle: (cb) => {
      life.push(cb);
      return () => {
        const i = life.indexOf(cb);
        if (i >= 0) life.splice(i, 1);
      };
    },
    ...(opts.extra || {})
  });
  return {
    ctl, clock, dom, bridge, life,
    emitLife: (e) => [...life].forEach((cb) => cb(e)),
    overlays: () => dom.stage.children.filter((c) => c.getAttribute('data-yin-lip-sync') === 'true').length
  };
}

describe('yinLipSyncRange edge inputs', () => {
  it('returns null for nullish, blank, malformed, and non-range payloads without throwing', () => {
    for (const input of [
      null, undefined, '', '   ', '{bad json}', '{ }', [], [1, 2], 5, true, Symbol.iterator,
      'RANGE -1 2', '-1:2', 'RANGE abc 2', 'hello world', '{"location":1,"length":1} trailing',
      { location: 1, length: 1, ok: false },
      { location: 1, length: 1, phase: 'done' },
      { start: -1, length: 1 },
      { location: 1, length: -3 },
      { location: NaN, length: 1 },
      { location: Infinity, length: 1 },
      { location: 1, length: -Infinity },
      { location: 'abc', length: 1 },
      {}
    ]) {
      assert.equal(parseSpeakRangeLine(input), null, String(typeof input === 'symbol' ? 'symbol' : JSON.stringify(input)));
    }
  });

  it('treats null location as missing (null) but coerces empty string to 0', () => {
    assert.equal(parseSpeakRangeLine({ location: null, length: 2 }), null);
    assert.deepEqual(parseSpeakRangeLine({ location: '', length: 2 }), {
      location: 0, length: 2, charCount: null, elapsedMs: null, text: null
    });
  });

  it('drops non-finite charCount / elapsedMs instead of propagating NaN', () => {
    const r = parseSpeakRangeLine({ location: 1, length: 2, charCount: 'x', elapsedMs: Infinity });
    assert.equal(r.charCount, null);
    assert.equal(r.elapsedMs, null);
  });

  it('slices utterance text by range and accepts numeric strings', () => {
    assert.equal(parseSpeakRangeLine({ location: 1, length: 2, utterance: 'hello world' }).text, 'el');
    assert.equal(parseSpeakRangeLine({ charIndex: '2', charLength: '3' }).location, 2);
    assert.equal(parseSpeakRangeLine('  RANGE 1 2 hello ').text, 'hello');
    assert.equal(parseSpeakRangeLine('x location=4 length=2').length, 2);
  });

  it('maps degenerate shapes to closed and never returns an unknown shape', () => {
    const valid = new Set(Object.values(MOUTH_SHAPES));
    for (const input of [undefined, null, '', '   ', '...', ' , ', { location: 0, length: 0 }]) {
      assert.equal(mapSpeakRangeToMouthShape(input), MOUTH_SHAPES.CLOSED);
    }
    for (const input of [
      { location: NaN, length: NaN },
      { location: 1, length: Infinity },
      { location: -5, length: 3, text: 'あ' },
      'RANGE 2 4 focus'
    ]) {
      for (const prev of [MOUTH_SHAPES.CLOSED, MOUTH_SHAPES.SLIGHT, MOUTH_SHAPES.HALF, 'bogus']) {
        assert.ok(valid.has(mapSpeakRangeToMouthShape(input, prev)));
      }
    }
  });

  it('debounce rejects non-finite now, tolerates bad last/interval, and drops clock rollback', () => {
    assert.equal(shouldAcceptRangeEvent(NaN, null), false);
    assert.equal(shouldAcceptRangeEvent(Infinity, null), false);
    assert.equal(shouldAcceptRangeEvent(10, NaN), true);
    assert.equal(shouldAcceptRangeEvent(10, undefined), true);
    assert.equal(shouldAcceptRangeEvent(100, 200), false);
    assert.equal(shouldAcceptRangeEvent(100, 0, NaN), true);
    assert.equal(shouldAcceptRangeEvent(100, 0, -50), true);
    assert.equal(shouldAcceptRangeEvent(100, 50, Infinity), false);
  });
});

describe('yinLipSyncController edge lifecycle', () => {
  it('repeated start subscribes once; dispose unsubscribes all and clears timers', () => {
    const h = setup();
    h.ctl.start();
    h.ctl.start();
    h.ctl.start();
    assert.deepEqual([h.bridge.status.length, h.bridge.range.length, h.life.length], [1, 1, 1]);
    h.bridge.emitStatus('speaking');
    h.clock.advance(400);
    assert.equal(h.ctl.getState().cadenceActive, true);
    assert.equal(h.clock.pendingCount(), 1);
    h.ctl.dispose();
    assert.equal(h.clock.pendingCount(), 0);
    assert.deepEqual([h.bridge.status.length, h.bridge.range.length, h.life.length], [0, 0, 0]);
    assert.equal(h.overlays(), 0);
    h.ctl.dispose();
    h.ctl.start();
    assert.deepEqual([h.bridge.status.length, h.bridge.range.length, h.life.length], [1, 1, 1]);
    h.ctl.dispose();
  });

  it('rapid speaking/stop/restart cycles never stack overlays or leak timers', () => {
    const h = setup();
    h.ctl.start();
    for (let i = 0; i < 25; i += 1) {
      h.bridge.emitStatus('speaking');
      h.bridge.emitStatus('speaking');
      h.clock.advance(i % 3 === 0 ? 50 : 1000);
      assert.ok(h.overlays() <= 1);
      h.bridge.emitStatus(i % 2 ? 'stopped' : { status: 'Done' });
      assert.equal(h.clock.pendingCount(), 0, 'timers after end #' + i);
      assert.equal(h.overlays(), 0);
      assert.equal(h.ctl.getState().speaking, false);
    }
    h.ctl.dispose();
  });

  it('stop() during cadence and during pause-close leaves no pending timers', () => {
    const h = setup();
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    h.clock.advance(1500);
    h.ctl.stop();
    h.clock.advance(5000);
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.ctl.getState().cadenceActive, false);

    h.bridge.emitStatus('speaking');
    h.bridge.emitRange({ location: 1, length: 3 });
    assert.equal(h.clock.pendingCount(), 2);
    h.ctl.stop();
    assert.equal(h.clock.pendingCount(), 0);
    h.clock.advance(5000);
    assert.equal(h.ctl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    h.ctl.dispose();
  });

  it('range events while silent are ignored and schedule nothing', () => {
    const h = setup();
    h.ctl.start();
    h.bridge.emitRange({ location: 1, length: 4 });
    h.ctl.handleRange('RANGE 0 3 hello');
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.overlays(), 0);
    assert.equal(h.ctl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    h.ctl.dispose();
  });

  it('malformed range payloads while speaking do not throw or change the mouth', () => {
    const h = setup();
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    for (const p of [null, undefined, '{bad', 42, [], { location: NaN, length: 2 }, { ok: false }]) {
      h.bridge.emitRange(p);
    }
    assert.equal(h.ctl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    h.ctl.dispose();
    assert.equal(h.clock.pendingCount(), 0);
  });

  it('weird status payloads are ignored', () => {
    const h = setup();
    h.ctl.start();
    for (const s of [null, undefined, 7, {}, { status: '' }, '   ']) h.bridge.emitStatus(s);
    assert.equal(h.ctl.getState().speaking, false);
    h.bridge.emitStatus('  SPEAKING ');
    assert.equal(h.ctl.getState().speaking, true);
    for (const e of [null, undefined, 'speaking', 3]) h.emitLife(e);
    assert.equal(h.ctl.getState().speaking, true);
    h.ctl.dispose();
  });

  it('missing document / stage degrades without throwing and leaves no timers after dispose', () => {
    const h = setup({ documentObj: null });
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    h.bridge.emitRange({ location: 1, length: 3 });
    h.clock.advance(3000);
    assert.equal(h.ctl.getState().mounted, false);
    h.bridge.emitStatus('done');
    h.ctl.dispose();
    assert.equal(h.clock.pendingCount(), 0);

    const noStage = setup({ extra: { getStage: () => null } });
    noStage.ctl.start();
    noStage.bridge.emitStatus('speaking');
    noStage.clock.advance(1000);
    assert.equal(noStage.ctl.getState().mounted, false);
    noStage.ctl.dispose();
    assert.equal(noStage.clock.pendingCount(), 0);
  });

  it('absent bridge still tracks lifecycle speech and cleans up', () => {
    const h = setup({ bridge: null });
    h.ctl.start();
    assert.equal(h.ctl.getState().hasBridge, false);
    h.emitLife({ type: 'speaking', utteranceId: 1 });
    assert.equal(h.ctl.getState().speaking, true);
    h.clock.advance(1000);
    assert.equal(h.ctl.getState().cadenceActive, true);
    h.emitLife({ type: 'done', utteranceId: 1 });
    assert.equal(h.ctl.getState().speaking, false);
    assert.equal(h.clock.pendingCount(), 0);
    h.ctl.dispose();
  });

  it('bridge subscribe throwing is swallowed and start still completes', () => {
    const h = setup({ bridgeOpts: { throwOnSubscribe: true } });
    assert.doesNotThrow(() => h.ctl.start());
    assert.equal(h.ctl.getState().started, true);
    h.emitLife({ type: 'speaking', utteranceId: 7 });
    assert.equal(h.ctl.getState().speaking, true);
    assert.doesNotThrow(() => h.ctl.dispose());
    assert.equal(h.clock.pendingCount(), 0);
  });

  it('stale end events of a preempted utterance keep the newer utterance speaking', () => {
    const h = setup();
    h.ctl.start();
    h.emitLife({ type: 'speaking', utteranceId: 1 });
    h.bridge.emitStatus('speaking');
    h.emitLife({ type: 'speaking', utteranceId: 2 });
    h.bridge.emitStatus('done');
    assert.equal(h.ctl.getState().speaking, true);
    h.emitLife({ type: 'done', utteranceId: 1 });
    assert.equal(h.ctl.getState().speaking, true);
    h.bridge.emitStatus('speaking');
    h.emitLife({ type: 'done', utteranceId: 2 });
    assert.equal(h.ctl.getState().speaking, false);
    assert.equal(h.clock.pendingCount(), 0);
    h.ctl.dispose();
  });

  it('reduced motion holds closed frame with no timers even under range bursts', () => {
    const h = setup({ reducedMotion: true });
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    for (let i = 0; i < 10; i += 1) {
      h.bridge.emitRange({ location: i, length: 3 });
      h.clock.advance(120);
    }
    h.clock.advance(5000);
    assert.equal(h.ctl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(h.clock.pendingCount(), 0);
    h.ctl.dispose();
  });

  it('isReducedMotionPreferred tolerates missing or throwing matchMedia', () => {
    assert.equal(isReducedMotionPreferred(null), false);
    assert.equal(isReducedMotionPreferred({}), false);
    assert.equal(isReducedMotionPreferred({ matchMedia() { throw new Error('x'); } }), false);
    assert.equal(isReducedMotionPreferred({ matchMedia: () => ({ matches: true }) }), true);
  });
});

describe('yinLipSync singleton + bootstrap', () => {
  const savedDocument = globalThis.document;
  afterEach(() => {
    resetYinLipSyncSingletonForTests();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });
  beforeEach(() => resetYinLipSyncSingletonForTests());

  it('initYinLipSync is idempotent and returns the same started controller', () => {
    const h1 = setup();
    const a = initYinLipSync({
      globalObj: {}, documentObj: h1.dom.documentObj, getBridge: () => h1.bridge,
      subscribeLifecycle: () => () => {}, setTimeoutFn: h1.clock.setTimeoutFn, clearTimeoutFn: h1.clock.clearTimeoutFn
    });
    const b = initYinLipSync();
    assert.equal(a, b);
    assert.equal(a.getState().started, true);
    assert.equal(h1.bridge.status.length, 1);
  });

  it('bootstrap is a no-op without document and initializes once when DOM is ready', async () => {
    delete globalThis.document;
    await import('./yinLipSyncBootstrap.js?nodoc');
    resetYinLipSyncSingletonForTests();

    const dom = createMockDom();
    const listeners = [];
    globalThis.document = {
      ...dom.documentObj,
      readyState: 'loading',
      addEventListener(type, cb, opts) { listeners.push({ type, cb, opts }); }
    };
    await import('./yinLipSyncBootstrap.js?loading');
    assert.equal(listeners.length, 1);
    assert.equal(listeners[0].type, 'DOMContentLoaded');
    assert.equal(listeners[0].opts?.once, true);
    listeners[0].cb();
    const started = initYinLipSync();
    assert.equal(started.getState().started, true);
    resetYinLipSyncSingletonForTests();

    globalThis.document = { ...dom.documentObj, readyState: 'complete', addEventListener() { throw new Error('should not listen'); } };
    await import('./yinLipSyncBootstrap.js?complete');
    assert.equal(initYinLipSync().getState().started, true);
  });
});
