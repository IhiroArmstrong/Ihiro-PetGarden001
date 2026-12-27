/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const shelf = readFileSync(join(here, 'SupremeKeepsakeShelfUI.js'), 'utf8');
const panel = readFileSync(join(here, 'FocusCoinsPanelUI.js'), 'utf8');

describe('SupremeKeepsakeShelfUI (#26)', () => {
  it('mounts gold and silver supreme artwork', () => {
    assert.match(shelf, /evaluation\.silverSrc/);
    assert.match(shelf, /evaluation\.goldSrc/);
    assert.match(shelf, /supreme-keepsake-\$\{tier\}-art/);
  });

  it('never darkens the artwork', () => {
    assert.doesNotMatch(shelf, /brightness\(/);
    assert.doesNotMatch(shelf, /saturate\(/);
    assert.doesNotMatch(shelf, /grayscale\(/);
    assert.match(shelf, /filter: none/);
  });

  it('is appended on the Practice imprints tab of Y\'s Collections', () => {
    assert.match(panel, /appendSupremeKeepsakeShelf\(this\.imprintsListEl\)/);
    assert.match(panel, /from '\.\/SupremeKeepsakeShelfUI\.js'/);
  });

  it('shows gentle progress and stage copy when not yet earned', () => {
    assert.match(shelf, /supreme-keepsake-progress/);
    assert.match(shelf, /SUPREME_KEEPSAKE_STAGE_NEEDED|K\.stageNeeded/);
  });
});
