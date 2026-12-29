/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');
const idle = readFileSync(join(here, 'customRitualsLibraryIdleSurface.js'), 'utf8');
const buttons = readFileSync(join(here, 'buttonStyles.js'), 'utf8');

test('T134-K4 panel renders four scene presets with Start and Copy and adjust', () => {
  assert.match(src, /buildPersonalRitualScenePresets/);
  assert.match(src, /custom-rituals-scene-presets/);
  assert.match(src, /custom-rituals-scene-start-\$\{preset\.id\}/);
  assert.match(src, /custom-rituals-scene-customize-\$\{preset\.id\}/);
  assert.match(src, /_startScenePreset/);
  assert.match(src, /_customizeScenePreset/);
  assert.match(src, /buildUserCopyFromRitual\(preset/);
  // Scene copy buttons must not match the e2e prefix custom-rituals-copy-.
  assert.doesNotMatch(src, /custom-rituals-copy-\$\{preset/);
});

test('T134-K4 create button uses shared warm ochre gold and secondary uses cream glass', () => {
  assert.match(buttons, /PRIMARY_BTN_BG/);
  assert.match(src, /from '\.\/buttonStyles\.js'/);
  assert.match(src, /custom-rituals-library-new[\s\S]*?background: \$\{PRIMARY_BTN_BG\}/);
  assert.match(src, /color: \$\{PRIMARY_BTN_TEXT\}/);
  assert.match(src, /border-color: \$\{PRIMARY_BTN_BORDER\}/);
  assert.match(src, /PRIMARY_BTN_BG_HOVER/);
  assert.match(src, /background: \$\{SECONDARY_BTN_BG\}/);
  assert.match(src, /SECONDARY_BTN_BG_HOVER/);
  assert.match(src, /T134_K4_CREATE_OWN_RITUAL/);
  assert.doesNotMatch(src, /#c47a4e|#8f4a2c/i);
});

test('T134-K4 scene presets use the 3 free tries counter without changing the entitlement gate', () => {
  assert.match(src, /paidFeatureTrialCounter\.js/);
  assert.match(src, /PERSONAL_RITUALS_TRIAL_FEATURE_ID = 'personal_rituals'/);
  assert.match(src, /consumePaidFeatureTrial/);
  assert.match(src, /PAID_FEATURE_TRIAL_REMAINING_MANY/);
  assert.match(src, /PAID_FEATURE_TRIAL_UNLOCK_BODY/);
  assert.doesNotMatch(src, /focus-tiger\.[a-z0-9.-]+\.v1/);
  // Existing locked paths still call the entitlement gate.
  assert.match(src, /_blockIfLocked\(\)[\s\S]*showFreeUserPaidFeatureNotice/);
  assert.match(idle, /hasCustomRitualAccess/);
  assert.match(idle, /isPersonalRitualScenePresetId/);
  assert.match(idle, /canUsePaidFeatureTrial\('personal_rituals'/);
  assert.match(idle, /opts\?\.scenePreset === true/);
});

test('T134-K4 JA scene cards use phrase-aware line breaking', () => {
  assert.match(src, /:lang\(ja\)[\s\S]*word-break: auto-phrase/);
  const jaStart = src.indexOf('.custom-rituals-library-panel:lang(ja) .custom-rituals-library-panel__scene-item');
  const jaRule = src.slice(jaStart, src.indexOf('}', jaStart));
  assert.ok(jaStart >= 0);
  assert.match(jaRule, /word-break: auto-phrase/);
  assert.match(jaRule, /overflow-wrap: break-word/);
  assert.doesNotMatch(jaRule, /overflow-wrap: anywhere/);
  assert.match(jaRule, /line-break: strict/);
  assert.match(src, /line-break: strict/);
});
