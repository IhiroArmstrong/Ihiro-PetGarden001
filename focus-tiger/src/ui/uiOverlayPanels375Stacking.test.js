/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { guidedMeditationNarrowLayerCss } from './GuidedMeditationUI.js';
import { groundExerciseChoiceNarrowLayerCss } from './GroundExerciseChoiceUI.js';
import { dailyNoticingNarrowLayerCss } from './DailyNoticingUI.js';
import { Z } from './zIndexLayers.js';

const PANELS = [
  {
    name: 'GuidedMeditationUI',
    file: './GuidedMeditationUI.js',
    rootId: 'guided-meditation',
    rootClass: 'guided-meditation',
    css: guidedMeditationNarrowLayerCss
  },
  {
    name: 'GroundExerciseChoiceUI',
    file: './GroundExerciseChoiceUI.js',
    rootId: 'ground-exercise-choice',
    rootClass: 'ground-exercise-choice',
    css: groundExerciseChoiceNarrowLayerCss
  },
  {
    name: 'DailyNoticingUI',
    file: './DailyNoticingUI.js',
    rootId: 'daily-noticing-card',
    rootClass: 'daily-noticing-card',
    css: dailyNoticingNarrowLayerCss
  }
];

for (const panel of PANELS) {
  test(`375 ${panel.name} lifts #ui-overlay above home chrome only while open`, () => {
    const css = panel.css();
    assert.match(css, /@media \(max-width: 479px\)/);

    const openLiftRe = new RegExp(
      String.raw`body\.ft-home-layout-v2\.ft-home-v2-phone:has\(#${panel.rootId}:not\(\[hidden\]\)\) #ui-overlay \{\s*z-index: (\d+);`
    );
    const match = css.match(openLiftRe);
    assert.ok(match, `${panel.name} must scope #ui-overlay lift to open state`);

    const liftedZ = Number(match[1]);
    assert.equal(liftedZ, Z.JOURNEY_LOG_DIM);
    assert.ok(liftedZ > Z.CLUSTER, 'above #ft-home-v2-left (CLUSTER 12)');
    assert.ok(liftedZ > Z.DOCK, 'above narrow home CTAs (DOCK 16)');
    assert.ok(liftedZ > Z.NARROW_SHELL, 'above #ft-narrow-idle-shell (NARROW_SHELL 30)');
    assert.ok(liftedZ < Z.NARROW_STAGE, 'below phone top bar (NARROW_STAGE 32)');

    const hiddenRe = new RegExp(
      String.raw`\.${panel.rootClass}\[hidden\] \{\s*display: none !important;`
    );
    assert.match(css, hiddenRe, `${panel.name} must keep [hidden] cleanly hidden`);
  });

  test(`${panel.name} uses Z.JOURNEY_LOG_DIM token without raw z-index literals`, () => {
    const src = readFileSync(new URL(panel.file, import.meta.url), 'utf8');
    assert.ok(
      src.includes('Z.JOURNEY_LOG_DIM'),
      `${panel.name} must reference Z.JOURNEY_LOG_DIM`
    );
    assert.doesNotMatch(
      src,
      /z-index:\s*\d+/,
      `${panel.name} must not hardcode raw z-index digits`
    );
  });
}

test('375 GuidedMeditationUI clears the 48px phone top bar', () => {
  const css = guidedMeditationNarrowLayerCss();
  assert.match(
    css,
    /body\.ft-home-layout-v2\.ft-home-v2-phone #guided-meditation \{[\s\S]*?--ft-v2-topbar-height,\s*48px/
  );
});
