/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 375 Sit options → reminder subpage blank: ReminderPreferenceUI must be able to
// open + adopt its own panel into the narrow drawer subpage slot without waiting
// for the shell's requestAnimationFrame callback.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ReminderPreferenceUI.js'), 'utf8');

describe('375 reminder preference subpage adoption fallback', () => {
  it('listens for clicks on the narrow drawer reminder row (not the favorite star)', () => {
    assert.match(src, /document\.addEventListener\('click', this\._onNarrowReminderRowClick, false\)/);
    assert.match(src, /#ft-narrow-options-drawer \[data-proxy="reminder"\]/);
    assert.match(src, /target\.closest\('\.ft-menu-favorite-btn'\)/);
    assert.match(src, /document\.removeEventListener\('click', this\._onNarrowReminderRowClick, false\)/);
  });

  it('re-checks with timers rather than animation frames', () => {
    const block = src.slice(src.indexOf('_scheduleNarrowReminderSheetEnsure() {'));
    assert.match(block, /window\.setTimeout\(\(\) => this\._ensureNarrowReminderSheetPanel\(\), delay\)/);
    assert.doesNotMatch(block.slice(0, 400), /requestAnimationFrame/);
  });

  it('opens and adopts the reminder panel only into an empty or own narrow subpage slot', () => {
    const start = src.indexOf('_ensureNarrowReminderSheetPanel() {');
    const body = src.slice(start, src.indexOf('dispose() {', start));
    assert.match(body, /ft-pref-sheet-embed/);
    assert.match(body, /getElementById\('ft-narrow-options-drawer'\)/);
    assert.match(body, /slot\.children\.length > 0 && !slot\.contains\(this\.panel\)/);
    assert.match(body, /this\.openPanel\(\)/);
    assert.match(body, /adoptPreferencePanelIntoSheet\(panel, slot\)/);
    assert.match(src, /from '\.\.\/core\/preferenceSheetEmbed\.js'/);
  });
});
