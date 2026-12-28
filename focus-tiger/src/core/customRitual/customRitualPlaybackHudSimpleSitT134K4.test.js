/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveSilenceSimpleSitCue } from './customRitualPlaybackHud.js';
import { SIMPLE_SIT_STEP_IDS } from '../simpleSitFlow.js';

test('T134-K4 silence step walks the five simple-sit stages in order', () => {
  const durationSec = 180;
  const seen = [];
  for (let remaining = durationSec; remaining >= 0; remaining -= 1) {
    const cue = resolveSilenceSimpleSitCue({ durationSec, remainingSec: remaining });
    if (seen[seen.length - 1] !== cue.stepId) seen.push(cue.stepId);
    assert.equal(cue.showsCountdown, false);
  }
  assert.deepEqual(seen, [...SIMPLE_SIT_STEP_IDS]);
});

test('T134-K4 silence cue opens with transition and ends with closing (10 min)', () => {
  const first = resolveSilenceSimpleSitCue({ durationSec: 600, remainingSec: 600 });
  assert.equal(first.stepId, 'transition');
  assert.equal(first.titleKey, 'SIMPLE_SIT_STEP_TRANSITION_TITLE');
  const last = resolveSilenceSimpleSitCue({ durationSec: 600, remainingSec: 1 });
  assert.equal(last.stepId, 'closing');
  assert.equal(last.titleKey, 'SIMPLE_SIT_STEP_CLOSING_TITLE');
});

test('T134-K4 silence cue keeps the user music choice and tolerates bad input', () => {
  assert.equal(
    resolveSilenceSimpleSitCue({ durationSec: 180, remainingSec: 90, musicEnabled: true })
      .musicEnabled,
    true
  );
  assert.equal(
    resolveSilenceSimpleSitCue({ durationSec: 180, remainingSec: 90 }).musicEnabled,
    false
  );
  const bad = resolveSilenceSimpleSitCue(null);
  assert.equal(bad.stepId, 'transition');
  assert.equal(bad.progress, 0);
});

test('T134-K4 playback HUD renders the simple-sit cue instead of a silence countdown', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./customRitualPlaybackHud.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\.\/simpleSitFlow\.js'/);
  assert.match(src, /dataset\.simpleSitStep/);
  assert.doesNotMatch(src, /from '[^']*\/ui\//);
});
