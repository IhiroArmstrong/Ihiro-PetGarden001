/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_REJECT,
  buildCustomRitualFromInput,
  migrateAndNormalizeLibrary,
  normalizeStepForLoad,
  validateStepsForWrite
} from './customRitualSchema.js';

test('unknown step kind is dropped on load', () => {
  const warnings = [];
  assert.equal(normalizeStepForLoad({ kind: 'chips' }, warnings), null);
  assert.ok(warnings.includes('dropped_unknown_step_kind'));
});

test('ambient step kind is dropped on load', () => {
  const warnings = [];
  assert.equal(
    normalizeStepForLoad({ kind: 'ambient', soundId: 'rain' }, warnings),
    null
  );
  assert.ok(warnings.includes('dropped_ambient_step_kind'));
});

test('library load skips unknown kinds and keeps valid steps', () => {
  const result = migrateAndNormalizeLibrary({
    schemaVersion: 1,
    rituals: [
      {
        id: 'crt_one',
        title: 'Mix',
        locale: 'en',
        origin: 'user',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ambientSoundId: null,
        steps: [
          { kind: 'bell', role: 'open' },
          { kind: 'ambient', soundId: 'rain' },
          { kind: 'prompt', text: 'Hello' }
        ]
      }
    ]
  });
  assert.equal(result.ok, true);
  assert.equal(result.library?.rituals[0].steps.length, 2);
  assert.equal(result.library?.rituals[0].steps[1].kind, 'prompt');
});

test('corrupt library shape falls back to empty rituals', () => {
  const result = migrateAndNormalizeLibrary(null);
  assert.equal(result.library?.rituals.length, 0);
  assert.equal(result.library?.schemaVersion, 1);
});

test('future schemaVersion yields empty library with version reason', () => {
  const result = migrateAndNormalizeLibrary({ schemaVersion: 99, rituals: [] });
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.VERSION);
  assert.equal(result.library?.rituals.length, 0);
});

test('validateStepsForWrite rejects more than 12 steps', () => {
  const steps = Array.from({ length: CUSTOM_RITUAL_MAX_STEPS + 1 }, () => ({
    kind: 'bell',
    role: 'open'
  }));
  const result = validateStepsForWrite(steps);
  assert.equal(result.ok, false);
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS);
});

test('validateStepsForWrite rejects ambient as step kind', () => {
  const result = validateStepsForWrite([
    { kind: 'ambient', soundId: 'rain' }
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.INVALID_STEP_KIND);
});

test('buildCustomRitualFromInput requires title', () => {
  const result = buildCustomRitualFromInput({
    title: '   ',
    locale: 'en',
    origin: 'user',
    steps: []
  });
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.TITLE);
});