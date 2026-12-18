/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_SOURCE_ID,
  creditSecondsForCustomRitualSteps,
  customRitualDurationMinutes
} from './customRitualPracticeCredit.js';

test('breath wall-clock plus silence count; bell and prompt are 0', () => {
  const steps = [
    { kind: 'bell', role: 'open' },
    {
      kind: 'breath',
      inhaleSec: 4,
      holdSec: 2,
      exhaleSec: 4,
      waitSec: 1,
      rounds: 2
    },
    { kind: 'prompt', text: 'Stay with this.' },
    { kind: 'silence', durationSec: 30, intervalBellSec: 10 },
    { kind: 'bell', role: 'close' }
  ];
  // breath: (4+2+4+1)*2 = 22; silence 30; bells/prompt 0
  assert.equal(creditSecondsForCustomRitualSteps(steps), 52);
  assert.equal(customRitualDurationMinutes(steps), Math.round(52 / 60));
  assert.equal(CUSTOM_RITUAL_SOURCE_ID, 'custom-ritual');
});

test('bell-and-prompt-only rituals credit 0 seconds and 0 minutes', () => {
  const steps = [
    { kind: 'bell', role: 'open' },
    { kind: 'prompt', text: 'A short line.' },
    { kind: 'bell', role: 'close' }
  ];
  assert.equal(creditSecondsForCustomRitualSteps(steps), 0);
  assert.equal(customRitualDurationMinutes(steps), 0);
});

test('interval bells on silence do not add credited seconds', () => {
  assert.equal(
    creditSecondsForCustomRitualSteps([
      { kind: 'silence', durationSec: 90, intervalBellSec: 15 }
    ]),
    90
  );
  assert.equal(customRitualDurationMinutes([{ kind: 'silence', durationSec: 90 }]), 2);
});

test('non-finite step durations (Infinity / overflow) do not poison credited seconds or minutes', () => {
  const steps = [
    { kind: 'breath', inhaleSec: Number.POSITIVE_INFINITY, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 2 },
    { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: Number.POSITIVE_INFINITY },
    { kind: 'silence', durationSec: Number.POSITIVE_INFINITY }
  ];
  const sec = creditSecondsForCustomRitualSteps(steps);
  const min = customRitualDurationMinutes(steps);
  assert.equal(Number.isFinite(sec), true);
  assert.equal(Number.isFinite(min), true);
  assert.equal(sec, 16);
  assert.equal(min, 0);
});
