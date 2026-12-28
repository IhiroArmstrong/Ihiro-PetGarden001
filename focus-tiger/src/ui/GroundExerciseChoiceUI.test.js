/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

test('GroundExerciseChoiceUI exposes stable testids and choice routes', () => {
  const src = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');
  assert.match(src, /ground-exercise-choice/);
  assert.match(src, /ground-exercise-\$\{choice\.route\}/);
  assert.match(src, /RESET_ROUTES\.GROUND/);
  assert.match(src, /RESET_ROUTES\.LOOK/);
  assert.match(src, /GROUND_EXERCISE_FEEL_LABEL/);
  assert.match(src, /GROUND_EXERCISE_LOOK_LABEL/);
});

test('GroundExerciseChoiceUI uses overlay backdrop dim like Five Moments', () => {
  const src = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');
  assert.match(src, /createOverlayBackdrop/);
  assert.match(src, /zIndex: Z\.OVERLAY_DIM/);
});

test('T133-K1 choice cards drop system emoji and use line SVG icons', () => {
  const src = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');
  assert.equal(src.includes('🪨'), false);
  assert.equal(src.includes('👀'), false);
  assert.equal(/emoji:\s*'/.test(src), false);
  assert.match(src, /<svg /);
  assert.match(src, /aria-hidden="true"/);
  assert.match(src, /GROUND_EXERCISE_CHOICE_ICONS/);
});

test('T133-K1 choice cards name the situation and the about-one-minute expectation', () => {
  const src = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');
  assert.match(src, /T133_GROUND_CHOICE_FEEL_SCENE/);
  assert.match(src, /T133_GROUND_CHOICE_LOOK_SCENE/);
  assert.match(src, /T133_GROUND_CHOICE_DURATION/);
  const slice = JSON.parse(
    readFileSync(join(here, '../locales/slices/t133-k1-grounding-redesign.json'), 'utf8')
  );
  assert.match(slice.en.T133_GROUND_CHOICE_DURATION, /1 minute/);
  assert.match(slice.zh.T133_GROUND_CHOICE_DURATION, /1 分钟/);
  assert.match(slice.ja.T133_GROUND_CHOICE_DURATION, /1分/);
  for (const loc of ['en', 'zh', 'ja']) {
    assert.ok(slice[loc].T133_GROUND_CHOICE_FEEL_SCENE.length > 4);
    assert.ok(slice[loc].T133_GROUND_CHOICE_LOOK_SCENE.length > 4);
  }
});

test('T133-K1 choice cards use warm cream secondary tokens and keep dialog semantics', () => {
  const src = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');
  assert.match(src, /SECONDARY_BTN_BG/);
  assert.match(src, /SECONDARY_BTN_BORDER/);
  assert.match(src, /from '\.\/buttonStyles\.js'/);
  assert.match(src, /role', 'dialog'/);
  assert.match(src, /aria-modal', 'true'/);
  assert.match(src, /pushOverlayEscapeLayer/);
  assert.match(src, /closeBtn\.setAttribute\('aria-label'/);
  assert.match(src, /prefers-reduced-motion: reduce/);
  assert.match(src, /:lang\(ja\)/);
  assert.match(src, /word-break: auto-phrase/);
});
