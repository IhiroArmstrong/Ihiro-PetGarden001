/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { RITUAL_RECIPE_STORAGE_KEY } from '../ritualRecipe/ritualRecipeStore.js';
import {
  CUSTOM_RITUAL_REJECT,
  CUSTOM_RITUAL_MAX_STEPS
} from './customRitualSchema.js';
import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual,
  deleteCustomRitual,
  getCustomRitualById,
  readCustomRitualLibrary,
  setCustomRitualSteps,
  updateCustomRitual,
  writeCustomRitualLibrary
} from './customRitualStore.js';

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

test('empty storage yields empty custom ritual library', () => {
  const library = readCustomRitualLibrary(mem());
  assert.equal(library.schemaVersion, 1);
  assert.deepEqual(library.rituals, []);
});

test('create read update delete round-trip', () => {
  const storage = mem();
  const created = createCustomRitual(
    {
      title: 'Desk reset',
      locale: 'en',
      origin: 'user',
      ambientSoundId: 'rain',
      steps: [
        { kind: 'bell', role: 'open' },
        {
          kind: 'breath',
          inhaleSec: 4,
          holdSec: 0,
          exhaleSec: 6,
          waitSec: 0,
          rounds: 3
        }
      ]
    },
    storage
  );
  assert.equal(created.ok, true);
  const id = created.ritual?.id;
  assert.ok(id);

  const readBack = getCustomRitualById(id, storage);
  assert.equal(readBack?.title, 'Desk reset');
  assert.equal(readBack?.steps.length, 2);

  const updated = updateCustomRitual(
    id,
    { title: 'Longer desk reset', ambientSoundId: null },
    storage
  );
  assert.equal(updated.ok, true);
  assert.equal(getCustomRitualById(id, storage)?.title, 'Longer desk reset');

  const removed = deleteCustomRitual(id, storage);
  assert.equal(removed.ok, true);
  assert.equal(getCustomRitualById(id, storage), null);
});

test('setCustomRitualSteps persists array order', () => {
  const storage = mem();
  const created = createCustomRitual(
    {
      title: 'Order test',
      locale: 'en',
      origin: 'user',
      steps: [
        { kind: 'prompt', text: 'First' },
        { kind: 'prompt', text: 'Second' }
      ]
    },
    storage
  );
  const id = created.ritual?.id;
  assert.ok(id);

  const reordered = setCustomRitualSteps(
    id,
    [
      { kind: 'prompt', text: 'Second' },
      { kind: 'bell', role: 'close' },
      { kind: 'prompt', text: 'First' }
    ],
    storage
  );
  assert.equal(reordered.ok, true);
  const steps = getCustomRitualById(id, storage)?.steps ?? [];
  assert.equal(steps[0].text, 'Second');
  assert.equal(steps[1].kind, 'bell');
  assert.equal(steps[2].text, 'First');
});

test('write rejects over 12 steps', () => {
  const storage = mem();
  const tooMany = Array.from({ length: CUSTOM_RITUAL_MAX_STEPS + 1 }, () => ({
    kind: 'bell',
    role: 'open'
  }));
  const result = createCustomRitual(
    {
      title: 'Too long',
      locale: 'en',
      origin: 'user',
      steps: tooMany
    },
    storage
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS);
});

test('write rejects ambient step kind', () => {
  const storage = mem();
  const result = createCustomRitual(
    {
      title: 'Bad ambient',
      locale: 'en',
      origin: 'user',
      steps: [{ kind: 'ambient', soundId: 'rain' }]
    },
    storage
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, CUSTOM_RITUAL_REJECT.INVALID_STEP_KIND);
});

test('corrupt JSON in storage does not throw; read returns empty library', () => {
  const storage = mem();
  storage.setItem(CUSTOM_RITUAL_STORAGE_KEY, '{not json');
  const library = readCustomRitualLibrary(storage);
  assert.equal(library.rituals.length, 0);
});

test('custom rituals storage does not read or write ritual-recipe key', () => {
  const storage = mem();
  storage.setItem(RITUAL_RECIPE_STORAGE_KEY, '{"schemaVersion":1,"marker":"recipe"}');

  writeCustomRitualLibrary(
    {
      schemaVersion: 1,
      rituals: [
        {
          id: 'crt_isolated',
          title: 'Isolated',
          locale: 'en',
          origin: 'user',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          ambientSoundId: null,
          steps: []
        }
      ]
    },
    storage
  );

  assert.ok(storage.getItem(CUSTOM_RITUAL_STORAGE_KEY)?.includes('crt_isolated'));
  assert.equal(
    storage.getItem(RITUAL_RECIPE_STORAGE_KEY),
    '{"schemaVersion":1,"marker":"recipe"}'
  );
  assert.equal(storage.getItem(RITUAL_RECIPE_STORAGE_KEY)?.includes('crt_isolated'), false);
});