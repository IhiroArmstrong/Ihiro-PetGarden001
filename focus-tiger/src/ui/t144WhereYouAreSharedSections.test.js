/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const detail = readFileSync(new URL('./GrowthJourneyDetailUI.js', import.meta.url), 'utf8');
const menu = readFileSync(new URL('./homeLayoutV2JourneyMenu.js', import.meta.url), 'utf8');
const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/t144-where-you-are-shared-sections.json', import.meta.url), 'utf8')
);

describe('T144 Where you are shared sections', () => {
  it('rail keeps lotus, lifetime and rhythm, and offers Goals & notes instead of the inline drawer', () => {
    assert.match(detail, /const railKeys = \['lotusRow', 'lifetimeEl', 'rhythmEl'\]/);
    assert.match(detail, /t144-goals-notes-entry/);
    assert.match(detail, /this\.open\(\{ focusSection: 'goals' \}\)/);
    assert.doesNotMatch(detail, /ensureHomeV2WhereMoreDrawer\(/);
  });

  it('full panel is same-source and splits Goals & Notes into three sub-cards', () => {
    assert.match(detail, /t144-subcard-goals/);
    assert.match(detail, /t144-subcard-notes/);
    assert.match(detail, /t144-subcard-papers/);
    assert.match(detail, /t144-not-level-hint/);
    assert.match(detail, /this\.notLevelEl\.hidden = true;/);
    assert.match(detail, /open\(opts = \{\}\)/);
  });

  it('journey menu Practice Paper opens the full panel focused on Practice Papers', () => {
    assert.match(menu, /detail\.open\(\{ focusSection: [\'"]papers[\'"] \}\)/);
    assert.doesNotMatch(menu, /expandHomeV2WhereMoreDrawer/);
  });

  it('new copy is trilingual and English avoids religious words', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      assert.ok(slice[locale].T144_GOALS_NOTES_ENTRY);
      assert.ok(slice[locale].T144_PRACTICE_GOALS);
      assert.ok(slice[locale].T144_PERSONAL_NOTES);
      assert.ok(slice[locale].T144_PRACTICE_PAPERS);
    }
    assert.equal(slice.en.T144_GOALS_NOTES_ENTRY, 'Goals & notes →');
    const en = Object.values(slice.en).join(' ');
    assert.doesNotMatch(en, /zen|meditat|sacred|spirit|pray|buddh|divine|soul/i);
    assert.match(detail, /word-break: auto-phrase/);
  });
});
