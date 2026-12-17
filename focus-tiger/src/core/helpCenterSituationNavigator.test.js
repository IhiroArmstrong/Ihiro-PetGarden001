/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HELP_CENTER_SITUATION_CHIPS,
  HELP_CENTER_SITUATION_NAV_HEADING_KEY
} from './helpCenterSituationNavigator.js';
import { findHelpCenterArticle } from './helpCenterCatalog.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/help-center.json'), 'utf8')
);
const helpUi = readFileSync(join(here, '../ui/HelpCenterUI.js'), 'utf8');

const EXPECTED_CHIP_ORDER = [
  'KB-EDU-0007',
  'KB-EDU-0008',
  'KB-EDU-0009',
  'KB-EDU-0010',
  'KB-EDU-0011',
  'KB-EDU-0012',
  'KB-EDU-0013'
];

test('situation navigator lists seven KB-EDU guides in brief order', () => {
  assert.equal(HELP_CENTER_SITUATION_CHIPS.length, 7);
  assert.deepEqual(
    HELP_CENTER_SITUATION_CHIPS.map((row) => row.articleId),
    EXPECTED_CHIP_ORDER
  );
  for (const { articleId, labelKey } of HELP_CENTER_SITUATION_CHIPS) {
    assert.ok(findHelpCenterArticle(articleId), articleId);
    for (const loc of ['en', 'zh', 'ja']) {
      assert.equal(typeof slice[loc][labelKey], 'string', `${loc} ${labelKey}`);
      assert.ok(slice[loc][labelKey].length > 0, `${loc} ${labelKey} empty`);
    }
  }
});

test('situation navigator heading is localized for en / zh / ja', () => {
  for (const loc of ['en', 'zh', 'ja']) {
    assert.equal(typeof slice[loc][HELP_CENTER_SITUATION_NAV_HEADING_KEY], 'string');
    assert.ok(slice[loc][HELP_CENTER_SITUATION_NAV_HEADING_KEY].length > 0);
  }
});

test('HelpCenterUI renders situation chips and opens articles on click', () => {
  assert.match(helpUi, /help-center-situation-nav/);
  assert.match(helpUi, /help-center-situation-chip-\$\{chip\.articleId\}/);
  assert.match(helpUi, /HELP_CENTER_SITUATION_CHIPS/);
  assert.match(helpUi, /_renderSituationNavigator/);
  const renderAt = helpUi.indexOf('  _renderSituationNavigator() {');
  assert.ok(renderAt >= 0);
  const renderFn = helpUi.slice(renderAt, helpUi.indexOf('  _speakClosestAskAnswer', renderAt));
  assert.match(renderFn, /this\._openArticle\(chip\.articleId\)/);
  assert.match(renderFn, /help-center-situation-chip-\$\{chip\.articleId\}/);
});