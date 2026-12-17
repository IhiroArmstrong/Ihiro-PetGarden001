/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  beginCoPracticeTimedSession,
  endCoPracticeTimedSessionActive,
  getActiveCoPracticeSessionId
} from '../core/coPracticeSessionJoinLedger.js';
import { decideAwakenEndCheckIn } from '../core/AwakenCheckInOrchestrator.js';
import {
  selectAdaptiveNextPractice,
  ADAPTIVE_NEXT_PRACTICE_IDS
} from '../core/adaptiveNextPractice.js';

const here = dirname(fileURLToPath(import.meta.url));
const uiHere = join(here, '../ui');

test('F-139 end check-in mounts after Reflection footer (not after wisdom tails)', () => {
  const awaken = readFileSync(join(uiHere, 'AwakenCheckInUI.js'), 'utf8');
  const adaptive = readFileSync(join(uiHere, 'AdaptiveNextPracticeUI.js'), 'utf8');
  assert.match(awaken, /mountIntoReflectionAfterFooter/);
  assert.match(adaptive, /mountIntoReflectionAfterFooter/);
  assert.match(awaken, /footer\.after\(root\)/);
  assert.match(adaptive, /footer\.after\(root\)/);
});

test('F-139 main opens end check-in before onboarding reposition (avoid throw skip)', () => {
  const main = readFileSync(join(here, '../main.js'), 'utf8');
  assert.match(
    main,
    /requestAnimationFrame\(\(\) => \{[\s\S]*?tryShowAwakenEndCheckIn\(\);[\s\S]*?repositionAll/
  );
});

test('F-139 beginCoPracticeTimedSession keeps an in-memory id for end check-in', () => {
  endCoPracticeTimedSessionActive();
  const id = beginCoPracticeTimedSession({
    offeredDefaultMinutes: 10,
    startedAtMs: 42
  });
  assert.ok(id);
  assert.equal(getActiveCoPracticeSessionId(), id);
  endCoPracticeTimedSessionActive();
});

test('F-139 decideAwakenEndCheckIn still gates on reflection open', () => {
  assert.equal(
    decideAwakenEndCheckIn({
      reflectionOpen: false,
      endOfferedForSession: false,
      checkInVisible: false
    }).show,
    false
  );
  assert.equal(
    decideAwakenEndCheckIn({
      reflectionOpen: true,
      endOfferedForSession: false,
      checkInVisible: false
    }).show,
    true
  );
});

test('F-139 / F-137 ease pick can offer next chip; tired/skip/adaptation-off do not invite aggressively', () => {
  const ease = selectAdaptiveNextPractice({
    adaptationEnabled: true,
    invitePaused: false,
    hourlyInviteUsed: false,
    endLabel: 'ease',
    reason: 'pick',
    catalog: { sameDurationMinutes: 10, pauseFirst: true, ground: true }
  });
  assert.ok(ease);
  assert.equal(ease.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION);
  assert.equal(ease.invite, true);

  const tired = selectAdaptiveNextPractice({
    adaptationEnabled: true,
    invitePaused: false,
    hourlyInviteUsed: false,
    endLabel: 'tired',
    reason: 'pick',
    catalog: { pauseFirst: true, shorterMinutes: null }
  });
  assert.ok(tired);
  assert.equal(tired.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST);

  const skip = selectAdaptiveNextPractice({
    adaptationEnabled: true,
    invitePaused: false,
    hourlyInviteUsed: false,
    endLabel: null,
    reason: 'dismiss',
    catalog: { sameDurationMinutes: 10 },
    lastOffer: null
  });
  assert.equal(skip, null);

  const off = selectAdaptiveNextPractice({
    adaptationEnabled: false,
    invitePaused: false,
    hourlyInviteUsed: false,
    endLabel: 'ease',
    reason: 'pick',
    catalog: { sameDurationMinutes: 10 }
  });
  assert.equal(off, null);
});
