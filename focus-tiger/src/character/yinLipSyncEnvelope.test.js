/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Yin offline neural TTS · Slice 1b: RMS envelope → 3-frame mouth overlay.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ENVELOPE_PAUSE_CLOSE_MS,
  DEFAULT_ENVELOPE_SAMPLE_RATE,
  DEFAULT_ENVELOPE_WINDOW_MS,
  buildYinLipSyncEnvelope,
  mapRmsToYinMouthShape,
  planYinLipSyncEnvelopeCues,
  sampleYinLipSyncEnvelopeAtMs,
  sampleYinLipSyncEnvelopeAtSec
} from './yinLipSyncEnvelope.js';
import { DEFAULT_RANGE_DEBOUNCE_MS, MOUTH_SHAPES } from './yinLipSyncRange.js';
import {
  LIP_SYNC_FALLBACK_CADENCE_MS,
  createYinLipSyncController,
  getYinLipSyncFramePaths
} from './yinLipSyncController.js';

/** Constant-amplitude PCM lasting `ms` at `sampleRate`. */
function tone(ms, amplitude, sampleRate = DEFAULT_ENVELOPE_SAMPLE_RATE) {
  const n = Math.round((sampleRate * ms) / 1000);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) out[i] = i % 2 === 0 ? amplitude : -amplitude;
  return out;
}

function concat(...parts) {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function shapes(env) {
  return env.frames.map((f) => f.shape);
}

describe('yinLipSyncEnvelope pure RMS mapping', () => {
  it('defaults target 24 kHz, 25ms windows and a 200ms pause', () => {
    assert.equal(DEFAULT_ENVELOPE_SAMPLE_RATE, 24000);
    assert.equal(DEFAULT_ENVELOPE_WINDOW_MS, 25);
    assert.equal(DEFAULT_ENVELOPE_PAUSE_CLOSE_MS, 200);
  });

  it('silence → closed', () => {
    const env = buildYinLipSyncEnvelope(tone(500, 0));
    assert.equal(env.frames.length, 20);
    assert.ok(shapes(env).every((s) => s === MOUTH_SHAPES.CLOSED));
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 250), MOUTH_SHAPES.CLOSED);
  });

  it('mid-energy PCM → slight', () => {
    const env = buildYinLipSyncEnvelope(tone(300, 0.06));
    assert.ok(shapes(env).every((s) => s === MOUTH_SHAPES.SLIGHT));
    for (const f of env.frames) assert.ok(Math.abs(f.rms - 0.06) < 1e-5);
  });

  it('high-energy PCM → half', () => {
    const env = buildYinLipSyncEnvelope(tone(300, 0.3));
    assert.ok(shapes(env).every((s) => s === MOUTH_SHAPES.HALF));
  });

  it('honors configurable thresholds', () => {
    const env = buildYinLipSyncEnvelope(tone(100, 0.06), { halfThreshold: 0.05 });
    assert.ok(shapes(env).every((s) => s === MOUTH_SHAPES.HALF));
    const quiet = buildYinLipSyncEnvelope(tone(100, 0.03), {
      silenceThreshold: 0.01,
      slightThreshold: 0.04
    });
    assert.ok(shapes(quiet).every((s) => s === MOUTH_SHAPES.CLOSED));
    assert.equal(mapRmsToYinMouthShape(0.5), MOUTH_SHAPES.HALF);
    assert.equal(mapRmsToYinMouthShape(0.05), MOUTH_SHAPES.SLIGHT);
    assert.equal(mapRmsToYinMouthShape(0), MOUTH_SHAPES.CLOSED);
    assert.equal(mapRmsToYinMouthShape(NaN), MOUTH_SHAPES.CLOSED);
  });

  it('pause >200ms returns to closed; micro-dips ≤200ms hold the previous shape', () => {
    const sr = 24000;
    // 200ms speech, 200ms silence (not longer than 200 → hold), 100ms speech,
    // 250ms silence (longer than 200 → closed), 100ms speech.
    const env = buildYinLipSyncEnvelope(
      concat(
        tone(200, 0.3, sr),
        tone(200, 0, sr),
        tone(100, 0.06, sr),
        tone(250, 0, sr),
        tone(100, 0.3, sr)
      ),
      { sampleRate: sr }
    );
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 100), MOUTH_SHAPES.HALF);
    // Micro-dip windows: 200–400ms hold half.
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 250), MOUTH_SHAPES.HALF);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 390), MOUTH_SHAPES.HALF);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 450), MOUTH_SHAPES.SLIGHT);
    // Long pause 500–750ms: first 200ms hold slight, then closed.
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 600), MOUTH_SHAPES.SLIGHT);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 725), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 800), MOUTH_SHAPES.HALF);

    const custom = buildYinLipSyncEnvelope(
      concat(tone(100, 0.3, sr), tone(150, 0, sr)),
      { sampleRate: sr, pauseCloseMs: 100 }
    );
    assert.equal(sampleYinLipSyncEnvelopeAtMs(custom, 240), MOUTH_SHAPES.CLOSED);
  });

  it('works at 16 kHz, 24 kHz and 48 kHz with the same time alignment', () => {
    for (const sr of [16000, 24000, 48000]) {
      const env = buildYinLipSyncEnvelope(
        concat(tone(300, 0.06, sr), tone(300, 0, sr), tone(300, 0.3, sr)),
        { sampleRate: sr }
      );
      assert.equal(env.sampleRate, sr);
      assert.ok(Math.abs(env.durationMs - 900) < 1e-6, 'duration at ' + sr);
      assert.equal(env.frames.length, 36);
      assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 150), MOUTH_SHAPES.SLIGHT, 'slight at ' + sr);
      assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 560), MOUTH_SHAPES.CLOSED, 'pause at ' + sr);
      assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 750), MOUTH_SHAPES.HALF, 'half at ' + sr);
    }
  });

  it('never throws on invalid, empty, or NaN inputs', () => {
    const bad = [null, undefined, 42, 'abc', {}, [], new Float32Array(0), NaN, { frames: null }];
    for (const input of bad) {
      const env = buildYinLipSyncEnvelope(input, { sampleRate: 'x', windowMs: -1 });
      assert.deepEqual(env.frames, []);
      assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 0), MOUTH_SHAPES.CLOSED);
    }
    for (const sr of [0, -24000, NaN, Infinity, null]) {
      const env = buildYinLipSyncEnvelope(tone(100, 0.3), { sampleRate: sr });
      assert.equal(env.sampleRate, DEFAULT_ENVELOPE_SAMPLE_RATE);
    }
    const withNaN = new Float32Array([NaN, 0.3, Infinity, -0.3, NaN]);
    const env = buildYinLipSyncEnvelope(withNaN, { windowMs: 0.01 });
    assert.ok(env.frames.every((f) => Number.isFinite(f.rms)));
    assert.doesNotThrow(() => buildYinLipSyncEnvelope([0.2, 'a', null, 0.2]));
    assert.deepEqual(planYinLipSyncEnvelopeCues(null), []);
  });

  it('timestamp lookup supports ms and sec, clamping before start / after end / NaN', () => {
    const env = buildYinLipSyncEnvelope(concat(tone(200, 0.3), tone(100, 0.06)));
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 50), MOUTH_SHAPES.HALF);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 200), MOUTH_SHAPES.SLIGHT);
    assert.equal(sampleYinLipSyncEnvelopeAtSec(env, 0.05), MOUTH_SHAPES.HALF);
    assert.equal(sampleYinLipSyncEnvelopeAtSec(env, 0.25), MOUTH_SHAPES.SLIGHT);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, -1), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtSec(env, -0.5), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 300), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, 9999), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, NaN), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtSec(env, undefined), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtMs(null, 10), MOUTH_SHAPES.CLOSED);
    assert.equal(sampleYinLipSyncEnvelopeAtSec({}, 0.01), MOUTH_SHAPES.CLOSED);
  });

  it('plans debounced cues (≥95ms apart) and closes at the end', () => {
    const env = buildYinLipSyncEnvelope(
      concat(tone(50, 0.06), tone(25, 0.3), tone(200, 0.06), tone(50, 0.3))
    );
    const cues = planYinLipSyncEnvelopeCues(env, { debounceMs: DEFAULT_RANGE_DEBOUNCE_MS });
    for (let i = 1; i < cues.length - 1; i += 1) {
      assert.ok(cues[i].atMs - cues[i - 1].atMs >= DEFAULT_RANGE_DEBOUNCE_MS);
    }
    assert.equal(cues[0].shape, MOUTH_SHAPES.SLIGHT);
    assert.deepEqual(cues[cues.length - 1], { atMs: env.durationMs, shape: MOUTH_SHAPES.CLOSED });
  });
});

// ---- controller harness ----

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

function setup({ reduced = false } = {}) {
  const head = createMockElement('head');
  const stage = createMockElement('div', 'sprite-stage');
  stage.appendChild(createMockElement('img'));
  const documentObj = {
    head,
    documentElement: head,
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => (id === 'sprite-stage' ? stage : null)
  };
  let statusCb = null;
  let rangeCb = null;
  const bridge = {
    onStatus(cb) { statusCb = cb; return () => { statusCb = null; }; },
    onRange(cb) { rangeCb = cb; return () => { rangeCb = null; }; }
  };
  const clock = createClock();
  const ctrl = createYinLipSyncController({
    globalObj: { matchMedia: () => ({ matches: reduced }) },
    documentObj,
    getBridge: () => bridge,
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    preload: false
  }).start();
  return {
    ctrl,
    stage,
    clock,
    status: (s) => statusCb?.(s),
    range: (r) => rangeCb?.(r)
  };
}

describe('yinLipSyncController envelope playback', () => {
  it('startEnvelopePlayback drives slight/half from the envelope and closes at the end', () => {
    const h = setup();
    const env = buildYinLipSyncEnvelope(
      concat(tone(300, 0.06), tone(300, 0, 24000), tone(300, 0.3))
    );
    assert.equal(h.ctrl.startEnvelopePlayback(env), true);
    assert.equal(h.ctrl.getState().speaking, true);
    assert.equal(h.ctrl.getState().envelopeActive, true);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);

    h.clock.advance(10);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    h.clock.advance(540);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    h.clock.advance(100);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    // Cadence fallback never overrides the envelope.
    assert.equal(h.ctrl.getState().cadenceActive, false);
    h.clock.advance(300);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(h.ctrl.getState().envelopeActive, false);
    h.clock.advance(2000);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(h.ctrl.getState().cadenceActive, false);
    h.ctrl.dispose();
  });

  it('accepts raw PCM and keeps shape switches at least 95ms apart', () => {
    const h = setup();
    // Rapid alternation every 25ms between mid and high energy.
    const parts = [];
    for (let i = 0; i < 16; i += 1) parts.push(tone(25, i % 2 === 0 ? 0.06 : 0.3));
    assert.equal(h.ctrl.startEnvelopePlayback(concat(...parts)), true);
    const seen = [];
    let prev = h.ctrl.getState().mouthShape;
    // Only during the audio: the final close at the end of the clip is an
    // utterance boundary, not a debounced in-speech switch.
    for (let t = 0; t < 395; t += 5) {
      h.clock.advance(5);
      const cur = h.ctrl.getState().mouthShape;
      if (cur !== prev) seen.push(t + 5);
      prev = cur;
    }
    assert.ok(seen.length >= 2);
    for (let i = 1; i < seen.length; i += 1) {
      assert.ok(seen[i] - seen[i - 1] >= DEFAULT_RANGE_DEBOUNCE_MS, 'switch gap ' + (seen[i] - seen[i - 1]));
    }
    h.ctrl.dispose();
  });

  it('feedEnvelope follows a caller clock with the 95ms debounce', () => {
    const h = setup();
    const env = buildYinLipSyncEnvelope(
      concat(tone(50, 0.06), tone(50, 0.3), tone(200, 0.06))
    );
    assert.equal(h.ctrl.feedEnvelope(env, { timeMs: 0 }), MOUTH_SHAPES.SLIGHT);
    assert.equal(h.ctrl.getState().mounted, true);
    // 50ms later the envelope says half, but <95ms since last switch → held.
    assert.equal(h.ctrl.feedEnvelope(env, { timeMs: 50 }), MOUTH_SHAPES.SLIGHT);
    assert.equal(h.ctrl.feedEnvelope(env, { timeMs: 95 }), MOUTH_SHAPES.HALF);
    assert.equal(h.ctrl.feedEnvelope(env, { timeSec: 0.2 }), MOUTH_SHAPES.SLIGHT);
    assert.equal(h.ctrl.feedEnvelope(env, { timeMs: 5000 }), MOUTH_SHAPES.CLOSED);
    assert.equal(h.ctrl.feedEnvelope(null, { timeMs: 0 }), MOUTH_SHAPES.CLOSED);
    h.ctrl.dispose();
  });

  it('prefers-reduced-motion holds the static closed frame for envelope playback', () => {
    const h = setup({ reduced: true });
    const env = buildYinLipSyncEnvelope(tone(400, 0.3));
    assert.equal(h.ctrl.startEnvelopePlayback(env), false);
    h.clock.advance(200);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(h.ctrl.feedEnvelope(env, { timeMs: 100 }), MOUTH_SHAPES.CLOSED);
    const overlay = h.stage.children.find((c) => c.getAttribute('data-yin-lip-sync') === 'true');
    assert.equal(overlay.src, getYinLipSyncFramePaths().closed);
    h.ctrl.dispose();
  });

  it('stop / end status / dispose cancel envelope cues and reset to closed', () => {
    for (const finish of ['stop', 'done', 'dispose']) {
      const h = setup();
      const env = buildYinLipSyncEnvelope(concat(tone(100, 0.3), tone(300, 0, 24000), tone(200, 0.06)));
      h.ctrl.startEnvelopePlayback(env);
      h.clock.advance(20);
      assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
      if (finish === 'stop') h.ctrl.stop();
      else if (finish === 'done') h.status({ status: 'done' });
      else h.ctrl.dispose();
      assert.equal(h.ctrl.getState().speaking, false, finish);
      assert.equal(h.ctrl.getState().mounted, false, finish);
      assert.equal(h.ctrl.getState().envelopeActive, false, finish);
      assert.equal(h.clock.pendingCount(), 0, finish);
      h.clock.advance(1000);
      assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED, finish);
    }

    const h = setup();
    h.ctrl.feedEnvelope(buildYinLipSyncEnvelope(tone(300, 0.3)), { timeMs: 10 });
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    assert.equal(h.ctrl.stopEnvelopePlayback(), true);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.CLOSED);
    assert.equal(h.ctrl.getState().speaking, true);
    h.ctrl.dispose();
  });

  it('keeps 100% backward compatibility with onRange + 95ms debounce + 210ms fallback', () => {
    const h = setup();
    h.status({ status: 'speaking' });
    // No onRange → cadence fallback arms and alternates every 210ms.
    assert.equal(LIP_SYNC_FALLBACK_CADENCE_MS, 210);
    h.clock.advance(380);
    assert.equal(h.ctrl.getState().cadenceActive, true);
    const first = h.ctrl.getState().mouthShape;
    assert.equal(first, MOUTH_SHAPES.SLIGHT);
    h.clock.advance(210);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    h.status({ status: 'done' });

    h.status({ status: 'speaking' });
    h.range({ phase: 'range', location: 0, length: 4 });
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    assert.equal(h.ctrl.getState().cadenceActive, false);
    h.clock.advance(50);
    h.range({ phase: 'range', location: 5, length: 3 });
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    h.clock.advance(50);
    h.range({ phase: 'range', location: 9, length: 3 });
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    h.status({ status: 'done' });
    assert.equal(h.ctrl.getState().mounted, false);
    h.ctrl.dispose();
  });

  it('a genuine onRange event takes the mouth back from envelope playback', () => {
    const h = setup();
    h.ctrl.startEnvelopePlayback(buildYinLipSyncEnvelope(tone(600, 0.06)));
    h.clock.advance(10);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.SLIGHT);
    h.range({ phase: 'range', location: 0, length: 4 });
    assert.equal(h.ctrl.getState().envelopeActive, false);
    assert.equal(h.ctrl.getState().mouthShape, MOUTH_SHAPES.HALF);
    h.ctrl.dispose();
  });
});
