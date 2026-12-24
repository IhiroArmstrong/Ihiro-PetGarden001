/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const mainSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../main.js'),
  'utf8'
);

test('first-run cold start opens frameless opening stage instead of Why Samatia cover card', () => {
  assert.match(mainSrc, /function maybeOfferColdStartGoalCard\(\)/);
  assert.match(mainSrc, /coldStartOpeningStageUI\?\.open\(\)/);
  assert.match(mainSrc, /whySamatiaDeckUI\.open\(\{\s*manual:\s*true\s*\}\)/);
  assert.match(
    mainSrc,
    /onReplayOpening:\s*\(\)\s*=>\s*\{\s*closeGrowthOverlayCards\(\);\s*coldStartOpeningStageUI\?\.open\(\{\s*manual:\s*true\s*\}\);\s*\}/
  );
  const offerBlock = mainSrc.slice(
    mainSrc.indexOf('function maybeOfferColdStartGoalCard'),
    mainSrc.indexOf('function maybeOfferFiveMomentsCompassFirstCard')
  );
  assert.doesNotMatch(offerBlock, /coldStartGoalCardUI\.open\(\)/);
  assert.doesNotMatch(offerBlock, /whySamatiaDeckUI\?\.open\(\)/);
});

test('overlay snapshot treats opening stage and deck as coldStartGoalOpen for arbitration', () => {
  assert.match(mainSrc, /__coldStartOpeningStage\?\.isOpen/);
  assert.match(mainSrc, /__whySamatiaDeck\?\.isOpen/);
});
