/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wide home: the empty-library "Restore from email" chip must yield while the
// breath duration card (micro-ritual pick) or another practice selection panel
// is open, and come back on the empty idle home.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATES } from '../core/StateManager.js';
import { evaluateEmailJourneyEmptyLibraryChip } from '../core/practiceBackup/emailJourneyEmptyLibrary.js';
import { setPracticeBackupCloudEnabledForTests } from '../core/practiceBackup/practiceBackupCloudEnabled.js';

const here = dirname(fileURLToPath(import.meta.url));

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    }
  };
}

test('empty-library chip hides while a practice flow panel is open and shows on idle home', () => {
  setPracticeBackupCloudEnabledForTests(true);
  const base = {
    storage: memoryStorage(),
    isDesktop: true,
    firstSceneOpen: false,
    welcomeSequencePlaying: false,
    focusing: false,
    sessionState: STATES.IDLE,
    channel: 'direct'
  };
  assert.equal(evaluateEmailJourneyEmptyLibraryChip(base).shouldShow, true);
  const open = evaluateEmailJourneyEmptyLibraryChip({
    ...base,
    practiceFlowOpen: true
  });
  assert.equal(open.shouldShow, false);
  assert.equal(open.reason, 'practice-flow-open');
  assert.equal(
    evaluateEmailJourneyEmptyLibraryChip({ ...base, practiceFlowOpen: false })
      .shouldShow,
    true
  );
});

test('D4 chrome treats the duration card and practice selection panels as practice flow', () => {
  const src = readFileSync(join(here, 'emailJourneyD4Chrome.js'), 'utf8');
  assert.match(src, /practiceFlowOpen: isPracticeFlowOpen\(snapshot\)/);
  for (const flag of [
    'microRitualOpen',
    'companionPickerOpen',
    'focusDurationPickerOpen',
    'arrivalOpen',
    'ritualFlowOpen'
  ]) {
    assert.match(src, new RegExp(`snapshot\\.${flag} === true`));
  }
  assert.match(src, /getElementById\?\.\('micro-ritual'\)/);
  assert.match(src, /new MutationObserver/);
});
