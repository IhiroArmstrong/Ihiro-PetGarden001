/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 375 Sit options → Window subpage blank: main.js constructs WindowLayoutPreferenceUI
// twice, so the sheet adopts the first (hidden, never opened) duplicate panel by id.
// The live instance must move the stale duplicate out and adopt its own panel.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'WindowLayoutPreferenceUI.js'), 'utf8');
const ensureBody = () => {
  const start = src.indexOf('_ensureNarrowWindowSheetPanel() {');
  return src.slice(start, src.indexOf('closePanel() {', start));
};

describe('375 Window layout preference subpage duplicate-panel adoption', () => {
  it('listens for clicks on the narrow drawer Window row (not the favorite star)', () => {
    assert.match(src, /document\.addEventListener\('click', this\._onNarrowWindowRowClick, false\)/);
    assert.match(src, /#ft-narrow-options-drawer \[data-proxy="window-layout"\]/);
    assert.match(src, /target\.closest\('\.ft-menu-favorite-btn'\)/);
  });

  it('re-checks with timers rather than animation frames', () => {
    assert.match(src, /window\.setTimeout\(\(\) => this\._ensureNarrowWindowSheetPanel\(\), delay\)/);
    assert.doesNotMatch(src, /requestAnimationFrame/);
  });

  it('only the opened (live) instance may claim the narrow subpage slot', () => {
    assert.match(ensureBody(), /if \(!this\._expanded\) return;/);
    assert.match(ensureBody(), /ft-pref-sheet-embed/);
    assert.match(ensureBody(), /getElementById\('ft-narrow-options-drawer'\)/);
  });

  it('moves a hidden duplicate panel with the same id out of the slot and adopts its own panel', () => {
    const body = ensureBody();
    assert.match(body, /child\.id === 'window-layout-preference-panel'/);
    assert.match(body, /dup\.id = 'window-layout-preference-panel-duplicate'/);
    assert.match(body, /adoptPreferencePanelIntoSheet\(this\.panel, slot\)/);
    assert.match(src, /from '\.\.\/core\/preferenceSheetEmbed\.js'/);
  });

  it('treats the embedded panel as inside for outside-pointer dismissal', () => {
    assert.match(src, /this\.root\.contains\(target\) \|\| this\.panel\.contains\(target\)/);
  });
});
