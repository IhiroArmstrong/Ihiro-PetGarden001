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
  RITUAL_RECIPE_PROMPT_LABEL_KEYS,
  promptLabelKeyForId
} from './ritualRecipePromptLabels.js';
import { RITUAL_RECIPE_PROMPT_IDS } from './ritualRecipeAssets.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(
    join(here, '../../locales/slices/ritual-recipe-prompt-labels.json'),
    'utf8'
  )
);

test('every catalog prompt id has a short label key', () => {
  for (const id of RITUAL_RECIPE_PROMPT_IDS) {
    const key = promptLabelKeyForId(id);
    assert.ok(key, `missing label key for ${id}`);
    assert.equal(key, RITUAL_RECIPE_PROMPT_LABEL_KEYS[id]);
  }
});

test('prompt label keys exist in en/zh/ja slices', () => {
  for (const lang of ['en', 'zh', 'ja']) {
    const bag = slice[lang];
    assert.ok(bag, lang);
    for (const key of Object.values(RITUAL_RECIPE_PROMPT_LABEL_KEYS)) {
      assert.equal(typeof bag[key], 'string', `${lang}.${key}`);
      assert.ok(bag[key].length > 0, `${lang}.${key} empty`);
      assert.doesNotMatch(bag[key], /^\w+\.\w+/, `${lang}.${key} looks like an id`);
    }
  }
});

test('unknown ids return null', () => {
  assert.equal(promptLabelKeyForId('nope'), null);
  assert.equal(promptLabelKeyForId(null), null);
});
