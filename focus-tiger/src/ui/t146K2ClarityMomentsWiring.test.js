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
const read = (rel) => readFileSync(join(here, rel), 'utf8');

test('T146-K2 wires breathing, sit, and grounding through clarityMomentsPracticeWiring', () => {
  const micro = read('./MicroRitualUI.js');
  const sit = read('./SimpleSitUI.js');
  const ground = read('./RecoverResetPracticeUI.js');
  assert.match(micro, /createClarityPracticeSession\('breathing'\)/);
  assert.match(micro, /offerClarityBeforePrompt/);
  assert.match(micro, /mountClarityAfterInCompletion/);
  assert.match(micro, /clarity-after/);
  assert.match(sit, /createClarityPracticeSession\('sit'\)/);
  assert.match(sit, /simple-sit-clarity-after/);
  assert.match(sit, /mountClarityAfterInCompletion\(claritySession, clarityAfterHost\)/);
  assert.match(ground, /createClarityPracticeSession\('grounding'\)/);
  assert.match(ground, /RESET_ROUTES\.GROUND/);
  assert.match(ground, /mountClarityAfterInCompletion\(this\._claritySession, panel\)/);
});

test('T146-K2 post prompt is embedded, and skipped pre-practice uses the subtle inline entry', () => {
  const wiring = read('./clarityMomentsPracticeWiring.js');
  assert.match(wiring, /container/);
  assert.match(wiring, /preOutcome === 'skipped'/);
  assert.match(wiring, /clarity-subtle-entry/);
  assert.match(wiring, /saveClarityMoment/);
  assert.doesNotMatch(wiring, /position:\s*fixed/);
});

test('T132 three-breath global hotkey never mounts Clarity Moments prompts', () => {
  const quick = read('./threeBreathsQuickSession.js');
  const boot = read('./threeBreathsQuickSessionBootstrap.js');
  const bridge = read('../core/threeBreathsHotkeyBridge.js');
  for (const src of [quick, boot, bridge]) {
    assert.doesNotMatch(src, /clarityMoments|BeforeAfterReflection|clarityMomentsPracticeWiring/);
  }
});

test('T146-K2 Where you are full panel mounts the Clarity Moments list', () => {
  const detail = read('./GrowthJourneyDetailUI.js');
  const panel = read('./clarityMomentsWherePanel.js');
  assert.match(detail, /mountClarityMomentsWherePanel/);
  assert.match(detail, /t146-clarity-moments-host/);
  assert.match(panel, /listClarityMoments/);
  assert.match(panel, /deleteClarityMoment/);
  assert.match(panel, /clearClarityMoments/);
  assert.match(panel, /setBeforeAfterPromptEnabled/);
  assert.match(panel, /t146-clarity-moments-delete/);
  assert.match(panel, /t146-clarity-moments-clear/);
  assert.match(panel, /t146-clarity-moments-pref/);
});

test('T73 left-rail quiet reflection input keeps its left border inside the card', () => {
  const mount = read('./homeV2LeftQuietReflectionMount.js');
  assert.match(mount, /T73 P2/);
  assert.match(mount, /min-width:\s*0/);
  assert.match(mount, /max-width:\s*100%/);
  assert.match(mount, /box-sizing:\s*border-box/);
  assert.match(mount, /outline:\s*none/);
  assert.match(mount, /box-shadow:\s*inset/);
});

test('T146-K2 locale slice is trilingual and English avoids religious words', () => {
  const slice = JSON.parse(read('../locales/slices/t146-k2-clarity-moments-wiring.json'));
  for (const lang of ['en', 'zh', 'ja']) {
    assert.equal(typeof slice[lang].T146_K2_LIST_TITLE, 'string');
    assert.ok(slice[lang].T146_K2_LIST_TITLE.length > 0);
  }
  const en = Object.values(slice.en).join(' ');
  assert.doesNotMatch(en, /\b(god|pray|prayer|sin|holy|sacred|divine|worship|soul)\b/i);
});
