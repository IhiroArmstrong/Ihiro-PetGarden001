/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Offline edge guards for character sprite fit / playback zoom / cloak variant
 * and Yin's lip-sync range, controller and bootstrap modules.
 * Pure node:test, no DOM library, virtual clock only.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOAK_VARIANTS,
  WELLNESS_DAY_BANDS,
  pickCloakVariant,
  normalizeCloakVariant,
  cloakSleepSequenceKey,
  sleepingSequenceKey,
  dormantWakeSequenceKey,
  resolveWellnessDayBand
} from './cloakVariant.js';
import {
  SPRITE_DISPLAY_REFERENCE,
  containRect,
  contentScreenRect,
  computeSpriteDisplayTransform,
  spriteDisplayTransformCss
} from './spriteDisplayFit.js';
import {
  playbackZoomAtIndex,
  MEDITATION_STAR_REWARD_WIDTH_FILL_ZOOM
} from './spritePlaybackZoom.js';
import {
  MOUTH_SHAPES,
  mapSpeakRangeToMouthShape,
  parseSpeakRangeLine,
  shouldAcceptRangeEvent
} from './yinLipSyncRange.js';
import {
  createYinLipSyncController,
  getYinLipSyncFramePaths,
  initYinLipSync,
  resetYinLipSyncSingletonForTests
} from './yinLipSyncController.js';

const BAD_NUMBERS = [0, -1, NaN, Infinity, -Infinity, undefined, null, 'x', {}];
const VALID_SHAPES = new Set([MOUTH_SHAPES.CLOSED, MOUTH_SHAPES.SLIGHT, MOUTH_SHAPES.HALF]);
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

function finiteTransform(t) {
  return t && Number.isFinite(t.scale) && Number.isFinite(t.tx) && Number.isFinite(t.ty);
}

describe('cloakVariant edge inputs', () => {
  it('unknown, prototype-like and empty variants normalize to classic', () => {
    for (const v of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'STARLIGHT', 'Starlight', '', 'unknown', null, undefined, 1, {}, []]) {
      assert.equal(normalizeCloakVariant(v), CLOAK_VARIANTS.CLASSIC, String(v));
      assert.equal(cloakSleepSequenceKey(v), 'cloakSleep', String(v));
      assert.equal(sleepingSequenceKey(v), 'sleeping', String(v));
      assert.equal(dormantWakeSequenceKey(v), 'dormantWake', String(v));
    }
    assert.equal(normalizeCloakVariant('starlight'), 'starlight');
    assert.equal(cloakSleepSequenceKey('starlight'), 'starlightCloakSleep');
    assert.equal(sleepingSequenceKey('starlight'), 'starlightSleeping');
    assert.equal(dormantWakeSequenceKey('starlight'), 'starlightDormantWake');
  });

  it('variant tables are frozen and prototype is untouched', () => {
    assert.equal(Object.isFrozen(CLOAK_VARIANTS), true);
    assert.equal(Object.isFrozen(WELLNESS_DAY_BANDS), true);
    normalizeCloakVariant('__proto__');
    assert.equal(Object.prototype.polluted, undefined);
  });

  it('pickCloakVariant respects the 0.5 threshold and always returns a known variant', () => {
    assert.equal(pickCloakVariant(() => 0), 'classic');
    assert.equal(pickCloakVariant(() => 0.4999), 'classic');
    assert.equal(pickCloakVariant(() => 0.5), 'starlight');
    assert.equal(pickCloakVariant(() => 0.999), 'starlight');
    for (const r of [() => NaN, () => -1, () => 2, () => Infinity]) {
      assert.ok(['classic', 'starlight'].includes(pickCloakVariant(r)));
    }
  });

  it('resolveWellnessDayBand handles band edges and non-Date inputs', () => {
    const at = (h, m = 0) => new Date(2026, 5, 15, h, m);
    assert.equal(resolveWellnessDayBand(at(5, 59)), 'lateNight');
    assert.equal(resolveWellnessDayBand(at(6)), 'morning');
    assert.equal(resolveWellnessDayBand(at(9, 59)), 'morning');
    assert.equal(resolveWellnessDayBand(at(10)), 'day');
    assert.equal(resolveWellnessDayBand(at(21, 59)), 'day');
    assert.equal(resolveWellnessDayBand(at(22, 59)), 'day');
    assert.equal(resolveWellnessDayBand(at(23)), 'lateNight');
    assert.equal(resolveWellnessDayBand(at(0)), 'lateNight');
    for (const v of [new Date(NaN), '2026-06-15', 0, null, undefined, {}, at(8).getTime()]) {
      assert.equal(resolveWellnessDayBand(v), WELLNESS_DAY_BANDS.DAY, String(v));
    }
  });
});

describe('spriteDisplayFit degenerate geometry', () => {
  const palms = { width: 960, height: 960, content: { x: 100, y: 50, w: 700, h: 800 } };
  const zero = { scale: 0, width: 0, height: 0, left: 0, top: 0 };
  const identity = { scale: 1, tx: 0, ty: 0 };

  it('containRect returns a zero box for 0 / negative / non-finite / non-number sizes', () => {
    for (const v of BAD_NUMBERS) {
      assert.deepEqual(containRect(v, 864, 800, 600), zero, `naturalW ${String(v)}`);
      assert.deepEqual(containRect(1056, v, 800, 600), zero, `naturalH ${String(v)}`);
      assert.deepEqual(containRect(1056, 864, v, 600), zero, `containerW ${String(v)}`);
      assert.deepEqual(containRect(1056, 864, 800, v), zero, `containerH ${String(v)}`);
    }
    const ok = containRect(1000, 500, 500, 500);
    assert.deepEqual(ok, { scale: 0.5, width: 500, height: 250, left: 0, top: 125 });
  });

  it('computeSpriteDisplayTransform falls back to identity for degenerate source / container', () => {
    for (const v of BAD_NUMBERS) {
      for (const t of [
        computeSpriteDisplayTransform({ ...palms, width: v }, { width: 800, height: 600 }),
        computeSpriteDisplayTransform({ ...palms, height: v }, { width: 800, height: 600 }),
        computeSpriteDisplayTransform({ ...palms, content: { ...palms.content, h: v } }, { width: 800, height: 600 }),
        computeSpriteDisplayTransform(palms, { width: v, height: 600 }),
        computeSpriteDisplayTransform(palms, { width: 800, height: v })
      ]) {
        assert.deepEqual(t, identity, String(v));
      }
    }
    for (const fit of [null, undefined, {}, { content: {} }, { width: 960, height: 960 }, { width: 960, height: 960, content: null }, 'x']) {
      assert.deepEqual(computeSpriteDisplayTransform(fit, { width: 800, height: 600 }), identity, JSON.stringify(fit));
    }
    for (const c of [null, undefined, {}, 'x']) {
      assert.deepEqual(computeSpriteDisplayTransform(palms, c), identity);
    }
  });

  it('non-finite content x/y/w and degenerate reference never yield NaN transforms', () => {
    for (const c of [
      { x: NaN, y: 0, w: 700, h: 800 },
      { x: 0, y: Infinity, w: 700, h: 800 },
      { x: 0, y: 0, w: NaN, h: 800 },
      { x: 0, y: 0 },
      { x: 0, y: 0, w: 700, h: 0.5 }
    ]) {
      const t = computeSpriteDisplayTransform({ ...palms, content: c }, { width: 800, height: 600 });
      assert.equal(finiteTransform(t), true, JSON.stringify(c));
    }
    for (const ref of [{ width: 1, height: 1 }, { width: 1056, height: 864 }, { width: 1056, height: 864, content: { x: 0, y: 0, w: 1, h: NaN } }, null]) {
      const t = computeSpriteDisplayTransform(palms, { width: 800, height: 600 }, ref);
      assert.equal(finiteTransform(t), true);
    }
  });

  it('invalid scaleMul falls back to 1x while a valid scaleMul scales up', () => {
    const base = computeSpriteDisplayTransform(palms, { width: 800, height: 600 });
    assert.ok(base.scale > 0 && base.scale !== 1);
    for (const v of [0, -1, NaN, Infinity, -Infinity, 'x', null]) {
      assert.deepEqual(computeSpriteDisplayTransform({ ...palms, scaleMul: v }, { width: 800, height: 600 }), base, String(v));
    }
    const big = computeSpriteDisplayTransform({ ...palms, scaleMul: 1.5 }, { width: 800, height: 600 });
    assert.ok(Math.abs(big.scale - base.scale * 1.5) < 1e-9);
  });

  it('reference-sized source is identity and CSS output rejects non-finite values', () => {
    assert.deepEqual(computeSpriteDisplayTransform({ ...SPRITE_DISPLAY_REFERENCE }, { width: 800, height: 600 }), identity);
    assert.equal(spriteDisplayTransformCss(identity), '');
    assert.equal(spriteDisplayTransformCss(null), '');
    assert.equal(spriteDisplayTransformCss(undefined), '');
    for (const t of [{ scale: NaN, tx: 0, ty: 0 }, { scale: 1.2, tx: Infinity, ty: 0 }, { scale: 1.2, tx: 0, ty: -Infinity }, { scale: '2', tx: 0, ty: 0 }]) {
      assert.equal(spriteDisplayTransformCss(t), '');
    }
    assert.equal(spriteDisplayTransformCss({ scale: 1.2, tx: 3, ty: 4 }), 'translate(3px, 4px) scale(1.2)');
  });

  it('contentScreenRect maps content through contain for valid input', () => {
    const r = contentScreenRect(SPRITE_DISPLAY_REFERENCE, 1056, 864);
    assert.equal(r.left, 212);
    assert.equal(r.anchorY, 115 + 749);
    assert.equal(r.anchorX, 212 + 645 / 2);
  });
});

describe('spritePlaybackZoom edge inputs', () => {
  it('clamps out-of-range and non-finite frame indices into [0, n-1]', () => {
    assert.equal(playbackZoomAtIndex(-5, 10, 1, 2), 1);
    assert.equal(playbackZoomAtIndex(-Infinity, 10, 1, 2), 1);
    assert.equal(playbackZoomAtIndex(99, 10, 1, 2), 2);
    assert.equal(playbackZoomAtIndex(Infinity, 10, 1, 2), 1);
    assert.equal(playbackZoomAtIndex(NaN, 10, 1, 2), 1);
    assert.equal(playbackZoomAtIndex('4.9', 10, 1, 2), playbackZoomAtIndex(4, 10, 1, 2));
    assert.equal(playbackZoomAtIndex(undefined, 10, 1.3, 2), 1.3);
  });

  it('degenerate frame counts behave as a single frame at `from`', () => {
    for (const n of [0, -3, NaN, Infinity, undefined, null, 'x']) {
      assert.equal(playbackZoomAtIndex(3, n, 1.2, 2), 1.2, String(n));
    }
    assert.equal(playbackZoomAtIndex(0, 1.9, 1.2, 2), 1.2);
  });

  it('non-finite from/to return 1 and interpolation is monotonic', () => {
    for (const v of [NaN, Infinity, -Infinity, 'x', undefined === undefined ? {} : 0]) {
      assert.equal(playbackZoomAtIndex(5, 10, v, 2), 1, String(v));
      assert.equal(playbackZoomAtIndex(5, 10, 1, v), 1, String(v));
    }
    let prev = -Infinity;
    for (let i = 0; i < 10; i += 1) {
      const z = playbackZoomAtIndex(i, 10, 1, MEDITATION_STAR_REWARD_WIDTH_FILL_ZOOM);
      assert.ok(Number.isFinite(z) && z >= prev);
      prev = z;
    }
    assert.equal(playbackZoomAtIndex(9, 10, 1, MEDITATION_STAR_REWARD_WIDTH_FILL_ZOOM), 16 / 11);
    assert.equal(playbackZoomAtIndex(5, 10), 1);
  });
});

describe('yinLipSyncRange edge inputs', () => {
  it('rejects negative, NaN and Infinity positions / lengths and non-range phases', () => {
    for (const p of [
      { location: -1, length: 2 },
      { location: 1, length: -2 },
      { location: NaN, length: 2 },
      { location: Infinity, length: 2 },
      { location: 1, length: -Infinity },
      { location: 1e400, length: 2 },
      { phase: 'done', location: 1, length: 2 },
      { ok: false, location: 1, length: 2 },
      'RANGE -1 2',
      '-1:2',
      '{bad}',
      [],
      42,
      true
    ]) {
      assert.equal(parseSpeakRangeLine(p), null, JSON.stringify(p));
    }
  });

  it('parses colon, key=value and utterance-slice forms', () => {
    assert.deepEqual(parseSpeakRangeLine('3:4'), { location: 3, length: 4, charCount: null, elapsedMs: null, text: null });
    assert.deepEqual(parseSpeakRangeLine('location=3 length=2'), { location: 3, length: 2, charCount: null, elapsedMs: null, text: null });
    assert.equal(parseSpeakRangeLine({ charIndex: 0, charLength: 3, utterance: 'hello' }).text, 'hel');
    assert.equal(parseSpeakRangeLine('{"location":2,"length":1}').location, 2);
  });

  it('maps degenerate ranges to closed and never returns an unknown shape', () => {
    for (const p of [null, undefined, 5, 'x', {}, { location: 1, length: 0 }, { location: 1, length: 2, text: '' }, { location: 1, length: 2, text: ' … ' }]) {
      assert.equal(mapSpeakRangeToMouthShape(p, 'half'), MOUTH_SHAPES.CLOSED, JSON.stringify(p));
    }
    for (const prev of ['__proto__', 'constructor', undefined, 'weird']) {
      assert.ok(VALID_SHAPES.has(mapSpeakRangeToMouthShape({ location: 1, length: 2 }, prev)), String(prev));
    }
    let prev = MOUTH_SHAPES.CLOSED;
    for (let i = 0; i < 20; i += 1) {
      const next = mapSpeakRangeToMouthShape({ location: i, length: 2 }, prev);
      assert.ok(VALID_SHAPES.has(next));
      if (i > 0) assert.notEqual(next, prev);
      prev = next;
    }
  });

  it('debounce rejects non-finite now, tolerates bad interval and drops clock rollback', () => {
    assert.equal(shouldAcceptRangeEvent(NaN, 0), false);
    assert.equal(shouldAcceptRangeEvent(Infinity, 0), false);
    assert.equal(shouldAcceptRangeEvent(0, null), true);
    assert.equal(shouldAcceptRangeEvent(0, NaN), true);
    assert.equal(shouldAcceptRangeEvent(50, 0), false);
    assert.equal(shouldAcceptRangeEvent(95, 0), true);
    assert.equal(shouldAcceptRangeEvent(10, 100), false);
    assert.equal(shouldAcceptRangeEvent(1, 0, NaN), true);
    assert.equal(shouldAcceptRangeEvent(1, 0, -5), true);
  });
});

describe('yinLipSyncController edge guards', () => {
  it('getYinLipSyncFramePaths builds paths and tolerates undefined / string overrides', () => {
    const p = getYinLipSyncFramePaths();
    assert.match(p.closed, /^\/sprites\/.+\/.+\/speak-lip-sync\/closed\.png$/);
    assert.deepEqual(getYinLipSyncFramePaths(undefined), p);
    assert.deepEqual(getYinLipSyncFramePaths('x'), p);
    const o = getYinLipSyncFramePaths({ characterId: 'a', outfitId: 'b' });
    assert.deepEqual(o, {
      closed: '/sprites/a/b/speak-lip-sync/closed.png',
      slight: '/sprites/a/b/speak-lip-sync/slight.png',
      half: '/sprites/a/b/speak-lip-sync/half.png'
    });
  });

  it('empty text and zero-length ranges keep the mouth closed; malformed ranges change nothing', () => {
    const h = setup();
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    h.bridge.emitRange({ location: 0, length: 3, text: 'hello' });
    const opened = h.ctl.getState().mouthShape;
    assert.notEqual(opened, 'closed');
    h.clock.advance(100);
    h.bridge.emitRange('garbage payload');
    assert.equal(h.ctl.getState().mouthShape, opened);
    h.bridge.emitRange({ location: 3, length: 0 });
    assert.equal(h.ctl.getState().mouthShape, 'closed');
    h.bridge.emitStatus('done');
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.overlays(), 0);
  });

  it('non-finite clock readings do not break range handling or leak timers', () => {
    const h = setup({ extra: { now: () => NaN } });
    h.ctl.start();
    h.bridge.emitStatus('speaking');
    h.bridge.emitRange({ location: 0, length: 3, text: 'hello' });
    assert.equal(h.ctl.getState().mouthShape, 'closed');
    h.bridge.emitStatus('done');
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.overlays(), 0);
  });

  it('non-finite debounce / pause durations never throw and stop clears everything', () => {
    for (const extra of [{ debounceMs: NaN }, { pauseCloseMs: NaN }, { debounceMs: -10, pauseCloseMs: Infinity }, ]) {
      const h = setup({ extra });
      h.ctl.start();
      h.bridge.emitStatus('speaking');
      h.bridge.emitRange({ location: 0, length: 3, text: 'hello' });
      h.clock.advance(2000);
      assert.ok(VALID_SHAPES.has(h.ctl.getState().mouthShape));
      h.ctl.stop();
      assert.equal(h.clock.pendingCount(), 0, JSON.stringify(extra));
      assert.equal(h.overlays(), 0);
      h.ctl.dispose();
      assert.equal(h.clock.pendingCount(), 0);
    }
  });

  it('preempting lifecycle utterance restarts cleanly; stale stop of old id is ignored', () => {
    const h = setup();
    h.ctl.start();
    h.emitLife({ type: 'speaking', utteranceId: 1 });
    h.clock.advance(500);
    assert.equal(h.ctl.getState().cadenceActive, true);
    assert.equal(h.overlays(), 1);
    h.emitLife({ type: 'speaking', utteranceId: 2 });
    const s = h.ctl.getState();
    assert.equal(s.speaking, true);
    assert.equal(s.mouthShape, 'closed');
    assert.equal(s.cadenceActive, false);
    assert.equal(h.clock.pendingCount(), 1);
    assert.equal(h.overlays(), 1);
    h.emitLife({ type: 'stopped', utteranceId: 1 });
    assert.equal(h.ctl.getState().speaking, true);
    h.emitLife({ type: 'done', utteranceId: 2 });
    assert.equal(h.ctl.getState().speaking, false);
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.overlays(), 0);
    assert.equal(h.dom.stage.classList.contains('ft-yin-lip-sync-active'), false);
  });

  it('weird lifecycle payloads never throw and dispose leaves no timers', () => {
    const h = setup();
    h.ctl.start();
    for (const e of [null, undefined, 1, 'speaking', {}, { type: 5 }, { type: 'done' }, { type: 'speaking', utteranceId: '1' }]) {
      assert.doesNotThrow(() => h.ctl.handleLifecycle(e), JSON.stringify(e));
    }
    h.ctl.dispose();
    assert.equal(h.clock.pendingCount(), 0);
    assert.equal(h.overlays(), 0);
  });

  it('unsubscribe functions that throw are swallowed on dispose', () => {
    const h = setup({ bridge: { onStatus: () => () => { throw new Error('u'); }, onRange: () => () => { throw new Error('u'); } } });
    h.ctl.start();
    assert.doesNotThrow(() => h.ctl.dispose());
    assert.equal(h.ctl.getState().started, false);
  });

  it('stage lookup throwing is isolated from later stop / dispose cleanup', () => {
    let boom = true;
    const h = setup({ extra: { getStage: () => { if (boom) throw new Error('stage'); return null; } } });
    h.ctl.start();
    assert.throws(() => h.bridge.emitStatus('speaking'));
    boom = false;
    assert.doesNotThrow(() => h.ctl.stop());
    assert.doesNotThrow(() => h.ctl.dispose());
    assert.equal(h.clock.pendingCount(), 0);
  });
});

describe('yinLipSync singleton + bootstrap', () => {
  const savedDocument = globalThis.document;
  beforeEach(() => resetYinLipSyncSingletonForTests());
  afterEach(() => {
    resetYinLipSyncSingletonForTests();
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });

  it('init after reset creates a fresh started controller; reset is idempotent', () => {
    const h = setup();
    const a = initYinLipSync({
      globalObj: {}, documentObj: h.dom.documentObj, getBridge: () => h.bridge,
      subscribeLifecycle: () => () => {}, setTimeoutFn: h.clock.setTimeoutFn, clearTimeoutFn: h.clock.clearTimeoutFn
    });
    assert.equal(initYinLipSync({}), a);
    resetYinLipSyncSingletonForTests();
    resetYinLipSyncSingletonForTests();
    assert.equal(a.getState().started, false);
    const h2 = setup();
    const b = initYinLipSync({
      globalObj: {}, documentObj: h2.dom.documentObj, getBridge: () => h2.bridge,
      subscribeLifecycle: () => () => {}, setTimeoutFn: h2.clock.setTimeoutFn, clearTimeoutFn: h2.clock.clearTimeoutFn
    });
    assert.notEqual(a, b);
    assert.equal(b.getState().started, true);
  });

  it('bootstrap without document is a no-op and does not create the singleton', async () => {
    delete globalThis.document;
    await import('./yinLipSyncBootstrap.js?guard-nodoc');
    const h = setup();
    const c = initYinLipSync({
      globalObj: {}, documentObj: h.dom.documentObj, getBridge: () => h.bridge,
      subscribeLifecycle: () => () => {}, setTimeoutFn: h.clock.setTimeoutFn, clearTimeoutFn: h.clock.clearTimeoutFn
    });
    assert.equal(h.bridge.status.length, 1);
    assert.equal(c.getState().started, true);
  });
});
