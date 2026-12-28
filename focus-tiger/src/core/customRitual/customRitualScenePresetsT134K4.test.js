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
  CUSTOM_RITUAL_STARTER_IDS,
  PERSONAL_RITUAL_SCENE_PRESET_IDS,
  buildPersonalRitualScenePresets,
  buildSlimStarterRituals,
  ensureCustomRitualStarters,
  isPersonalRitualScenePresetId
} from './customRitualStarters.js';
import { readCustomRitualLibrary } from './customRitualStore.js';
import { buildUserCopyFromRitual } from './customRitualsLibraryEditorLogic.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(
    join(here, '../../locales/slices/t134-k4-personal-rituals-presets.json'),
    'utf8'
  )
);

function tFor(locale) {
  return (key) => slice[locale]?.[key] ?? key;
}

test('T134-K4 four scene presets keep the step schema and planned lengths', () => {
  const presets = buildPersonalRitualScenePresets(tFor('en'), 'en');
  assert.equal(presets.length, 4);
  assert.deepEqual(
    presets.map((p) => p.title),
    ['Morning Arrival', 'After the Meeting', 'Evening Unwind', 'Weekend Stillness']
  );
  const byId = new Map(presets.map((p) => [p.id, p]));
  const plan = {
    [PERSONAL_RITUAL_SCENE_PRESET_IDS['morning-arrival']]: [180, 180],
    [PERSONAL_RITUAL_SCENE_PRESET_IDS['after-meeting']]: [180, 180],
    [PERSONAL_RITUAL_SCENE_PRESET_IDS['evening-unwind']]: [300, 180],
    [PERSONAL_RITUAL_SCENE_PRESET_IDS['weekend-stillness']]: [0, 600]
  };
  for (const [id, [breathSec, silenceSec]] of Object.entries(plan)) {
    const preset = byId.get(id);
    assert.ok(preset, id);
    for (const step of preset.steps) {
      assert.ok(['breath', 'silence', 'bell', 'prompt'].includes(step.kind));
    }
    const breath = preset.steps.find((s) => s.kind === 'breath');
    const silence = preset.steps.find((s) => s.kind === 'silence');
    assert.equal(silence.durationSec, silenceSec);
    if (breathSec === 0) {
      assert.equal(breath, undefined);
      assert.deepEqual(preset.steps.map((s) => s.kind), ['silence']);
    } else {
      assert.deepEqual(preset.steps.map((s) => s.kind), ['breath', 'silence']);
      const cycle = breath.inhaleSec + breath.holdSec + breath.exhaleSec + breath.waitSec;
      assert.equal(cycle * breath.rounds, breathSec);
    }
    assert.equal(preset.ambientSoundId, null);
  }
});

test('T134-K4 scene presets are not seeded and the three slim starters stay three', () => {
  const map = new Map();
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
  ensureCustomRitualStarters(storage, (k) => k, 'en');
  const lib = readCustomRitualLibrary(storage);
  assert.equal(lib.rituals.filter((r) => r.origin === 'starter').length, 3);
  assert.equal(buildSlimStarterRituals((k) => k, 'en').length, 3);
  assert.equal(Object.keys(CUSTOM_RITUAL_STARTER_IDS).length, 3);
  for (const id of Object.values(PERSONAL_RITUAL_SCENE_PRESET_IDS)) {
    assert.equal(lib.rituals.some((r) => r.id === id), false);
    assert.equal(isPersonalRitualScenePresetId(id), true);
  }
  assert.equal(isPersonalRitualScenePresetId(CUSTOM_RITUAL_STARTER_IDS.morning), false);
});

test('T134-K4 scene preset copy becomes an editable origin user ritual', () => {
  const [preset] = buildPersonalRitualScenePresets(tFor('ja'), 'ja');
  assert.equal(preset.title, slice.ja.T134_K4_SCENE_MORNING_ARRIVAL_TITLE);
  const copy = buildUserCopyFromRitual(preset, preset.title + ' (copy)', 'ja');
  assert.equal(copy.origin, 'user');
  assert.deepEqual(copy.steps, preset.steps.map((s) => ({ ...s })));
});

test('T134-K4 scene preset copy exists in en, zh and ja', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    for (const key of Object.keys(slice.en)) {
      assert.equal(typeof slice[locale][key], 'string', locale + ' ' + key);
      assert.ok(slice[locale][key].length > 0);
    }
  }
});
