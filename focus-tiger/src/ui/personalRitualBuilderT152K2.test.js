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
  CUSTOM_RITUAL_EDITOR_STEP_KINDS,
  buildCustomRitualDirectLink,
  defaultStepForKind,
  moveStepInList,
  removeStepInList
} from '../core/customRitual/customRitualsLibraryEditorLogic.js';
import {
  PERSONAL_RITUAL_BUILDER_TEMPLATE_ORDER,
  buildPersonalRitualBuilderTemplates,
  buildPersonalRitualScenePresets,
  buildSlimStarterRituals
} from '../core/customRitual/customRitualStarters.js';
import { parsePracticeDeepLink } from '../core/practiceDeepLinkParse.js';
import builderSlice from '../locales/slices/personal-ritual-builder-ui.json' with { type: 'json' };

const here = dirname(fileURLToPath(import.meta.url));
const panelSrc = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');
const idleSrc = readFileSync(join(here, 'customRitualsLibraryIdleSurface.js'), 'utf8');
const hudSrc = readFileSync(
  join(here, '..', 'core', 'customRitual', 'customRitualPlaybackHud.js'),
  'utf8'
);

test('T152-K2: editor supports all 6 step kinds plus immutable add/remove/reorder', () => {
  assert.deepEqual(
    [...CUSTOM_RITUAL_EDITOR_STEP_KINDS],
    ['breath', 'silence', 'bell', 'prompt', 'grounding', 'reflection']
  );
  const steps = [
    defaultStepForKind('bell'),
    defaultStepForKind('grounding'),
    defaultStepForKind('breath'),
    defaultStepForKind('reflection')
  ];
  const moved = moveStepInList(steps, 1, 1);
  assert.deepEqual(
    moved.map((s) => s.kind),
    ['bell', 'breath', 'grounding', 'reflection']
  );
  const removed = removeStepInList(moved, 2);
  assert.deepEqual(
    removed.map((s) => s.kind),
    ['bell', 'breath', 'reflection']
  );
  // Original array is untouched.
  assert.equal(steps.length, 4);
  assert.equal(removeStepInList(steps, -1).length, 4);
  assert.equal(removeStepInList(steps, 99).length, 4);
});

test('T152-K2: five curated starter templates include grounding + reflection and keep legacy presets intact', () => {
  const tEn = (k) => builderSlice.en[k] ?? k;
  const templates = buildPersonalRitualBuilderTemplates(tEn, 'en');
  assert.equal(templates.length, 5);
  assert.deepEqual(
    templates.map((t) => t.templateKey),
    [...PERSONAL_RITUAL_BUILDER_TEMPLATE_ORDER]
  );
  assert.deepEqual(
    templates.map((t) => t.title),
    [
      'My Morning Ritual',
      'My Deep Work Reset',
      'My Emotional Reset',
      'My Evening Practice',
      'My Weekend Retreat'
    ]
  );
  for (const tpl of templates) {
    assert.ok(tpl.steps.some((s) => s.kind === 'grounding'), tpl.title + ' includes grounding');
    assert.ok(tpl.steps.some((s) => s.kind === 'reflection'), tpl.title + ' includes reflection');
    assert.ok(tpl.summary.length > 0);
  }
  // Legacy slim starters (3) and T134-K4 scene presets (4) remain intact.
  assert.equal(buildSlimStarterRituals((k) => k, 'en').length, 3);
  assert.equal(buildPersonalRitualScenePresets((k) => k, 'en').length, 4);
});

test('T152-K2: locale slice has full en/ja/zh key parity', () => {
  const enKeys = Object.keys(builderSlice.en).sort();
  assert.deepEqual(Object.keys(builderSlice.ja).sort(), enKeys);
  assert.deepEqual(Object.keys(builderSlice.zh).sort(), enKeys);
  for (const loc of ['en', 'ja', 'zh']) {
    for (const key of enKeys) {
      assert.match(key, /^PERSONAL_RITUAL_BUILDER_/);
      assert.ok(typeof builderSlice[loc][key] === 'string' && builderSlice[loc][key].trim().length > 0);
    }
  }
});

test('T152-K2: direct link builder matches T149-K1b samatia://practice?start=ritual&id=<id> contract', () => {
  const id = 'crt_1234567890abcdef1234';
  const link = buildCustomRitualDirectLink(id);
  assert.equal(link, 'samatia://practice?start=ritual&id=crt_1234567890abcdef1234');
  const parsed = parsePracticeDeepLink('?start=ritual&id=' + id);
  assert.deepEqual(parsed, { start: 'ritual', ritualId: id, isCustom: true });

  assert.equal(buildCustomRitualDirectLink(''), null);
  assert.equal(buildCustomRitualDirectLink('__proto__'), null);
  assert.equal(buildCustomRitualDirectLink('bad id with spaces'), null);
});

test('T152-K2: CustomRitualsLibraryPanelUI exposes 6-block editor, 5 templates, direct link copy, and preserves Share to social', () => {
  assert.match(panelSrc, /buildPersonalRitualBuilderTemplates/);
  assert.match(panelSrc, /custom-rituals-builder-templates/);
  assert.match(panelSrc, /custom-rituals-template-use-/);
  assert.match(panelSrc, /custom-rituals-step-remove-/);
  assert.match(panelSrc, /custom-rituals-step-grounding-text-/);
  assert.match(panelSrc, /custom-rituals-step-reflection-text-/);
  assert.match(panelSrc, /custom-rituals-step-reflection-duration-/);
  assert.match(panelSrc, /custom-rituals-direct-link-/);
  assert.match(panelSrc, /custom-rituals-editor-direct-link/);
  assert.match(panelSrc, /buildCustomRitualDirectLink/);
  // #30-K3 Share to social is strictly preserved.
  assert.match(panelSrc, /openSocialShareSheet/);
  assert.match(panelSrc, /custom-rituals-share-social/);
  // Shared buttonStyles tokens remain in place.
  assert.match(panelSrc, /PRIMARY_BTN_BG/);
  assert.match(panelSrc, /SECONDARY_BTN_BG/);
});

test('T152-K2: playback host enables interactiveReflection and writes non-crisis reflections to Clarity Moments', () => {
  assert.match(idleSrc, /interactiveReflection:\s*true/);
  assert.match(idleSrc, /onReflectionSubmit:/);
  assert.match(idleSrc, /recordCustomRitualReflectionToClarityMoments/);
  assert.match(idleSrc, /onSubmitReflection:/);
  assert.match(idleSrc, /onSkipReflection:/);
  assert.match(idleSrc, /onSkipStep:/);
  // Playback HUD uses ochre gold primary & cream glass secondary without importing src/ui.
  assert.match(hudSrc, /rgb\(165, 130, 46\)/);
  assert.match(hudSrc, /rgba\(255, 252, 245, 0\.78\)/);
  assert.doesNotMatch(hudSrc, /from ['"][^'"]*\/ui\//);
});
