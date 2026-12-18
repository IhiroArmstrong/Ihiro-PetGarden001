/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AttentionSignals,
  DISTRACTION_LOG_THRESHOLD_MS,
  REFOCUS_DISPLAY_THRESHOLD_MS
} from './AttentionSignals.js';

class MockDocument extends EventTarget {
  hidden = false;
}

function setup() {
  let now = 0;
  const events = [];
  const windowRef = new EventTarget();
  const documentRef = new MockDocument();
  const signals = new AttentionSignals({
    windowRef,
    documentRef,
    now: () => now,
    onReturn: (event) => events.push(event)
  });
  signals.bind();
  signals.setEnabled(true);
  return {
    events,
    signals,
    windowRef,
    documentRef,
    setNow: (value) => {
      now = value;
    }
  };
}

test('ignores returns before the 20 second logging threshold', () => {
  const { events, windowRef, setNow } = setup();
  windowRef.dispatchEvent(new Event('blur'));
  setNow(DISTRACTION_LOG_THRESHOLD_MS - 1);
  windowRef.dispatchEvent(new Event('focus'));
  assert.deepEqual(events, []);
});

test('records a candidate after 20 seconds without displaying it', () => {
  const { events, windowRef, setNow } = setup();
  windowRef.dispatchEvent(new Event('blur'));
  setNow(DISTRACTION_LOG_THRESHOLD_MS);
  windowRef.dispatchEvent(new Event('focus'));
  assert.deepEqual(events, [
    { durationMs: DISTRACTION_LOG_THRESHOLD_MS, displayEligible: false }
  ]);
});

test('only permits display after more than 60 seconds', () => {
  const { events, windowRef, setNow } = setup();
  windowRef.dispatchEvent(new Event('blur'));
  setNow(REFOCUS_DISPLAY_THRESHOLD_MS + 1);
  windowRef.dispatchEvent(new Event('focus'));
  assert.equal(events[0].displayEligible, true);
});

test('deduplicates blur and hidden signals for the same departure', () => {
  const { events, windowRef, documentRef, setNow } = setup();
  windowRef.dispatchEvent(new Event('blur'));
  documentRef.hidden = true;
  documentRef.dispatchEvent(new Event('visibilitychange'));

  setNow(REFOCUS_DISPLAY_THRESHOLD_MS + 1);
  windowRef.dispatchEvent(new Event('focus'));
  assert.equal(events.length, 0);

  documentRef.hidden = false;
  documentRef.dispatchEvent(new Event('visibilitychange'));
  assert.equal(events.length, 1);
});

test('hidden && hideReason===tray must not onReturn Re-focus (SB-18)', () => {
  const { events, signals, windowRef, documentRef, setNow } = setup();
  signals.setHideReason('tray');
  windowRef.dispatchEvent(new Event('blur'));
  documentRef.hidden = true;
  documentRef.dispatchEvent(new Event('visibilitychange'));
  setNow(REFOCUS_DISPLAY_THRESHOLD_MS + 1);
  documentRef.hidden = false;
  documentRef.dispatchEvent(new Event('visibilitychange'));
  windowRef.dispatchEvent(new Event('focus'));
  signals.setHideReason('none');
  assert.deepEqual(events, []);
});

test('late tray reason cancels an in-flight hidden away without Re-focus', () => {
  const { events, signals, windowRef, documentRef, setNow } = setup();
  windowRef.dispatchEvent(new Event('blur'));
  documentRef.hidden = true;
  documentRef.dispatchEvent(new Event('visibilitychange'));
  setNow(REFOCUS_DISPLAY_THRESHOLD_MS + 1);
  signals.setHideReason('tray');
  documentRef.hidden = false;
  documentRef.dispatchEvent(new Event('visibilitychange'));
  windowRef.dispatchEvent(new Event('focus'));
  signals.setHideReason('none');
  assert.deepEqual(events, []);
});

test('unbind disables signals so late setHideReason does not emit ghost onAway', () => {
  let awayCount = 0;
  const windowRef = new EventTarget();
  const documentRef = new MockDocument();
  const signals = new AttentionSignals({
    windowRef,
    documentRef,
    now: () => 1000,
    onAway: () => {
      awayCount += 1;
    },
    onReturn: () => {}
  });
  signals.bind();
  signals.setEnabled(true);
  windowRef.dispatchEvent(new Event('blur'));
  assert.equal(awayCount, 1);

  signals.unbind();
  signals.setHideReason('none');
  assert.equal(awayCount, 1, 'late setHideReason after unbind must not fire ghost onAway');
});
