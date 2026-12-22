/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: attention away gate and AttentionSignals lifecycle.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AttentionSignals,
  DISTRACTION_LOG_THRESHOLD_MS,
  REFOCUS_DISPLAY_THRESHOLD_MS
} from './AttentionSignals.js';
import { isAttentionAway } from './attentionAwayGate.js';

class MockDocument extends EventTarget {
  hidden = false;
}

function setup(extra = {}) {
  let now = 0;
  const events = [];
  const resumes = [];
  const aways = [];
  const windowRef = new EventTarget();
  const documentRef = new MockDocument();
  const signals = new AttentionSignals({
    windowRef,
    documentRef,
    now: () => now,
    onAway: () => aways.push(1),
    onResume: () => resumes.push(1),
    onReturn: (e) => events.push(e),
    ...extra
  });
  signals.bind();
  signals.setEnabled(true);
  return {
    events, resumes, aways, signals, windowRef, documentRef,
    setNow: (v) => { now = v; }
  };
}

describe('isAttentionAway edge guard', () => {
  it('treats null, undefined-like and primitive states without throwing', () => {
    assert.equal(isAttentionAway(null), true);
    assert.equal(isAttentionAway(undefined), true);
    assert.equal(isAttentionAway('x'), true);
    assert.equal(isAttentionAway(0), true);
    assert.equal(isAttentionAway({}), true);
  });

  it('tray hide reason wins regardless of focus/visibility', () => {
    assert.equal(isAttentionAway({ hideReason: 'tray', windowFocused: false, documentVisible: false }), false);
    assert.equal(isAttentionAway({ hideReason: 'TRAY' }), true);
    assert.equal(isAttentionAway({ hideReason: null, windowFocused: true, documentVisible: true }), false);
  });
});

describe('AttentionSignals edge guard', () => {
  it('constructs with no options or null options and binds without DOM', () => {
    for (const opts of [undefined, null, 5]) {
      const s = new AttentionSignals(opts);
      assert.doesNotThrow(() => {
        s.bind();
        s.setEnabled(true);
        s.setHideReason('tray');
        s.unbind();
        s.unbind();
      });
    }
  });

  it('non-finite clock readings never emit NaN/Infinity durations', () => {
    for (const bad of [NaN, Infinity, -Infinity, undefined, 'abc']) {
      const s = setup();
      s.windowRef.dispatchEvent(new Event('blur'));
      s.setNow(bad);
      s.windowRef.dispatchEvent(new Event('focus'));
      assert.deepEqual(s.events, [], String(bad));
      assert.equal(s.resumes.length, 1);
      assert.equal(s.signals.awayStartedAt, null);
    }
  });

  it('non-finite clock at away start still allows a later finite return', () => {
    let t = NaN;
    const events = [];
    const windowRef = new EventTarget();
    const s = new AttentionSignals({
      windowRef,
      documentRef: new MockDocument(),
      now: () => t,
      onReturn: (e) => events.push(e)
    });
    s.bind();
    s.setEnabled(true);
    windowRef.dispatchEvent(new Event('blur'));
    t = REFOCUS_DISPLAY_THRESHOLD_MS + 5;
    windowRef.dispatchEvent(new Event('focus'));
    assert.equal(events.length, 1);
    assert.ok(Number.isFinite(events[0].durationMs));
  });

  it('throwing clock is isolated', () => {
    const windowRef = new EventTarget();
    const s = new AttentionSignals({
      windowRef,
      documentRef: new MockDocument(),
      now: () => { throw new Error('clock boom'); },
      onReturn: () => {}
    });
    s.bind();
    s.setEnabled(true);
    assert.doesNotThrow(() => windowRef.dispatchEvent(new Event('blur')));
    assert.doesNotThrow(() => windowRef.dispatchEvent(new Event('focus')));
  });

  it('clock rollback clamps to zero and does not log', () => {
    const s = setup();
    s.setNow(100_000);
    s.windowRef.dispatchEvent(new Event('blur'));
    s.setNow(1_000);
    s.windowRef.dispatchEvent(new Event('focus'));
    assert.deepEqual(s.events, []);
    assert.equal(s.resumes.length, 1);
  });

  it('repeated blur/focus and visibility toggles log each completed away once', () => {
    const s = setup();
    for (let i = 0; i < 3; i += 1) {
      s.windowRef.dispatchEvent(new Event('blur'));
      s.windowRef.dispatchEvent(new Event('blur'));
      s.documentRef.hidden = true;
      s.documentRef.dispatchEvent(new Event('visibilitychange'));
      s.setNow(s.events.length * 0 + (i + 1) * 100_000 + DISTRACTION_LOG_THRESHOLD_MS);
      s.windowRef.dispatchEvent(new Event('focus'));
      s.windowRef.dispatchEvent(new Event('focus'));
      s.documentRef.hidden = false;
      s.documentRef.dispatchEvent(new Event('visibilitychange'));
    }
    assert.equal(s.aways.length, 3);
    assert.equal(s.events.length, 3);
    for (const e of s.events) assert.ok(Number.isFinite(e.durationMs) && e.durationMs >= 0);
  });

  it('throwing callbacks do not break event dispatch or state', () => {
    const boom = () => { throw new Error('cb boom'); };
    const s = setup({ onAway: boom, onResume: boom, onReturn: boom });
    assert.doesNotThrow(() => s.windowRef.dispatchEvent(new Event('blur')));
    s.setNow(REFOCUS_DISPLAY_THRESHOLD_MS + 1);
    assert.doesNotThrow(() => s.windowRef.dispatchEvent(new Event('focus')));
    assert.equal(s.signals.awayStartedAt, null);
    // tray cancel path with throwing onResume
    s.windowRef.dispatchEvent(new Event('blur'));
    assert.doesNotThrow(() => s.signals.setHideReason('tray'));
    assert.equal(s.signals.awayStartedAt, null);
  });

  it('repeated bind does not double-register listeners; unbind removes them', () => {
    const s = setup();
    s.signals.bind();
    s.signals.bind();
    s.windowRef.dispatchEvent(new Event('blur'));
    assert.equal(s.aways.length, 1);
    s.signals.unbind();
    s.windowRef.dispatchEvent(new Event('focus'));
    s.windowRef.dispatchEvent(new Event('blur'));
    assert.equal(s.aways.length, 1);
  });

  it('disable clears an in-flight away so re-enable starts fresh', () => {
    const s = setup();
    s.windowRef.dispatchEvent(new Event('blur'));
    s.signals.setEnabled(false);
    s.setNow(REFOCUS_DISPLAY_THRESHOLD_MS * 2);
    s.windowRef.dispatchEvent(new Event('focus'));
    s.signals.setEnabled(true);
    assert.deepEqual(s.events, []);
  });
});
