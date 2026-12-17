/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_STEP_KINDS
} from './customRitualSchema.js';
import {
  createCustomRitual,
  readCustomRitualLibrary,
  updateCustomRitual
} from './customRitualStore.js';
import { buildUserCopyFromRitual } from './customRitualsLibraryEditorLogic.js';
import {
  CUSTOM_RITUAL_STARTER_IDS,
  assertSlimStarterShape,
  buildSlimStarterRituals,
  ensureCustomRitualStarters
} from './customRitualStarters.js';

const COPY = {
  CUSTOM_RITUALS_STARTER_MORNING_TITLE: 'Morning arrive',
  CUSTOM_RITUALS_STARTER_MORNING_WELCOME: 'Good morning.',
  CUSTOM_RITUALS_STARTER_MORNING_END: 'You are here.',
  CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_TITLE: 'Emotional reset',
  CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_WELCOME: 'Stay with the breath.',
  CUSTOM_RITUALS_STARTER_EMOTIONAL_RESET_END: 'You can return.',
  CUSTOM_RITUALS_STARTER_WORK_TRANSITION_TITLE: 'Work transition',
  CUSTOM_RITUALS_STARTER_WORK_TRANSITION_WELCOME: 'Work is complete.',
  CUSTOM_RITUALS_STARTER_WORK_TRANSITION_END: 'Welcome back.'
};

function tFn(key) {
  return COPY[key] ?? key;
}

function mem() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

test('three slim starters match schema: origin starter, no chips, no ambient kind, <=12 steps', () => {
  const starters = buildSlimStarterRituals(tFn, 'en');
  assert.equal(starters.length, 3);
  assert.deepEqual(
    starters.map((s) => s.id).sort(),
    Object.values(CUSTOM_RITUAL_STARTER_IDS).slice().sort()
  );
  for (const ritual of starters) {
    assert.equal(assertSlimStarterShape(ritual), true);
    assert.equal(ritual.origin, 'starter');
    assert.ok(ritual.steps.length <= CUSTOM_RITUAL_MAX_STEPS);
    assert.equal(
      ritual.steps.some((s) => s.kind === 'chips' || s.kind === 'ambient'),
      false
    );
    assert.equal(
      ritual.steps.every((s) => CUSTOM_RITUAL_STEP_KINDS.includes(s.kind)),
      true
    );
    assert.equal(ritual.ambientSoundId, null);
    const kinds = ritual.steps.map((s) => s.kind);
    assert.ok(kinds.includes('prompt'));
    assert.ok(kinds.includes('breath'));
    assert.ok(kinds.includes('bell'));
  }
});

test('copy starter as my practice yields independent origin user ritual', () => {
  const storage = mem();
  ensureCustomRitualStarters(storage, tFn, 'en');
  const starter = readCustomRitualLibrary(storage).rituals.find(
    (r) => r.id === CUSTOM_RITUAL_STARTER_IDS.morning
  );
  assert.ok(starter);
  const payload = buildUserCopyFromRitual(starter, 'Morning arrive (copy)', 'en');
  const created = createCustomRitual(payload, storage);
  assert.equal(created.ok, true);
  assert.equal(created.ritual.origin, 'user');
  assert.notEqual(created.ritual.id, starter.id);
  const edited = updateCustomRitual(
    created.ritual.id,
    { title: 'My morning' },
    storage
  );
  assert.equal(edited.ok, true);
  const again = readCustomRitualLibrary(storage);
  const stillStarter = again.rituals.find(
    (r) => r.id === CUSTOM_RITUAL_STARTER_IDS.morning
  );
  const copy = again.rituals.find((r) => r.id === created.ritual.id);
  assert.equal(stillStarter.title, 'Morning arrive');
  assert.equal(copy.title, 'My morning');
  assert.equal(copy.origin, 'user');
});

test('ensure starters is idempotent and does not overwrite user rituals', () => {
  const storage = mem();
  ensureCustomRitualStarters(storage, tFn, 'en');
  ensureCustomRitualStarters(storage, tFn, 'en');
  const first = readCustomRitualLibrary(storage);
  assert.equal(first.rituals.filter((r) => r.origin === 'starter').length, 3);
  createCustomRitual(
    {
      title: 'Mine',
      locale: 'en',
      origin: 'user',
      steps: [{ kind: 'prompt', text: 'Stay.' }]
    },
    storage
  );
  const userBefore = readCustomRitualLibrary(storage).rituals.find(
    (r) => r.origin === 'user' && r.title === 'Mine'
  );
  ensureCustomRitualStarters(storage, tFn, 'en');
  const after = readCustomRitualLibrary(storage);
  assert.equal(after.rituals.filter((r) => r.origin === 'starter').length, 3);
  assert.equal(
    after.rituals.filter((r) => r.id === CUSTOM_RITUAL_STARTER_IDS.morning)
      .length,
    1
  );
  const userAfter = after.rituals.find((r) => r.id === userBefore.id);
  assert.equal(userAfter.title, 'Mine');
  assert.equal(userAfter.origin, 'user');
});
