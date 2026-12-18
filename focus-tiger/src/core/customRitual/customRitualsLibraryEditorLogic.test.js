/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_REJECT,
  CUSTOM_RITUAL_MAX_STEPS
} from './customRitualSchema.js';
import {
  buildUserCopyFromRitual,
  customRitualLocaleFromUiLocale,
  defaultStepForKind,
  moveStepInList,
  rejectReasonToMessageKey,
  startRejectToMessageKey
} from './customRitualsLibraryEditorLogic.js';
import {
  createCustomRitual,
  readCustomRitualLibrary,
  setCustomRitualSteps
} from './customRitualStore.js';

test('customRitualLocaleFromUiLocale maps ja vs other to storage locales', () => {
  assert.equal(customRitualLocaleFromUiLocale('ja'), 'ja');
  assert.equal(customRitualLocaleFromUiLocale('zh'), 'en');
  assert.equal(customRitualLocaleFromUiLocale('en'), 'en');
});

test('moveStepInList reorders without mutating order at bounds', () => {
  const steps = [
    { kind: 'prompt', text: 'A' },
    { kind: 'prompt', text: 'B' },
    { kind: 'prompt', text: 'C' }
  ];
  const moved = moveStepInList(steps, 1, -1);
  assert.deepEqual(
    moved.map((s) => s.text),
    ['B', 'A', 'C']
  );
  assert.deepEqual(
    moveStepInList(moved, 0, -1).map((s) => s.text),
    ['B', 'A', 'C']
  );
});

test('setCustomRitualSteps keeps order after arrow-style reorder', () => {
  const map = new Map();
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
  const created = createCustomRitual(
    {
      title: 'Reorder',
      locale: 'en',
      origin: 'user',
      steps: [
        { kind: 'prompt', text: 'one' },
        { kind: 'prompt', text: 'two' }
      ]
    },
    storage
  );
  const id = created.ritual?.id;
  assert.ok(id);
  const reordered = moveStepInList(created.ritual.steps, 0, 1);
  const saved = setCustomRitualSteps(id, reordered, storage);
  assert.equal(saved.ok, true);
  const read = readCustomRitualLibrary(storage).rituals.find((r) => r.id === id);
  assert.deepEqual(
    read?.steps.map((s) => s.text),
    ['two', 'one']
  );
});

test('rejectReasonToMessageKey surfaces library limit and step cap', () => {
  assert.equal(
    rejectReasonToMessageKey(CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT),
    'CUSTOM_RITUALS_ERR_LIBRARY_LIMIT'
  );
  assert.equal(
    rejectReasonToMessageKey(CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS),
    'CUSTOM_RITUALS_ERR_TOO_MANY_STEPS'
  );
  assert.equal(startRejectToMessageKey('entitlement'), 'CUSTOM_RITUALS_LOCKED_HINT');
});

test('buildUserCopyFromRitual clones starter as user origin', () => {
  const payload = buildUserCopyFromRitual(
    {
      id: 'x',
      title: 'Morning',
      locale: 'en',
      origin: 'starter',
      createdAt: '',
      updatedAt: '',
      ambientSoundId: 'rain',
      steps: [{ kind: 'bell', role: 'open' }]
    },
    'Morning (copy)',
    'en'
  );
  assert.equal(payload.origin, 'user');
  assert.equal(payload.title, 'Morning (copy)');
  assert.equal(payload.steps.length, 1);
});

test('default step kinds respect four allowed kinds only', () => {
  assert.equal(defaultStepForKind('breath').kind, 'breath');
  assert.equal(defaultStepForKind('silence').kind, 'silence');
  assert.equal(defaultStepForKind('bell').kind, 'bell');
  assert.equal(defaultStepForKind('prompt').kind, 'prompt');
  assert.equal(CUSTOM_RITUAL_MAX_STEPS, 12);
});