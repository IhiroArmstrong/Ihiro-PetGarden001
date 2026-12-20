/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CONFIDE_RIGHT_DOCK_INSET_PX,
  CONFIDE_RIGHT_DOCK_WIDTH_PX,
  confideRightDockClearYinCss
} from './confideRightDockClearYinCss.js';

describe('ConfideToYinUI dock CSS', () => {
  const here = dirname(fileURLToPath(import.meta.url));

  it('drives the Confide root dock from confidePanelDockPlacement and ships dock CSS', () => {
    const confide = readFileSync(join(here, '../ui/ConfideToYinUI.js'), 'utf8');
    assert.match(confide, /confidePanelDockPlacement/);
    assert.match(confide, /this\.root\.dataset\.dock = confidePanelDockPlacement\(width\)/);
    assert.match(confide, /confideRightDockClearYinCss\(\)/);
  });

  it('right-docks the wide card off the midline with a 20–24px inset and 380–400px width', () => {
    const css = confideRightDockClearYinCss();
    assert.match(css, /@media \(min-width: 900px\)/);
    assert.match(css, /\.confide-to-yin\[data-dock\]\[data-dock='right'\]/);
    assert.match(css, /left: auto;/);
    assert.ok(CONFIDE_RIGHT_DOCK_INSET_PX >= 20 && CONFIDE_RIGHT_DOCK_INSET_PX <= 24);
    assert.ok(CONFIDE_RIGHT_DOCK_WIDTH_PX >= 380 && CONFIDE_RIGHT_DOCK_WIDTH_PX <= 400);
    assert.match(css, /@media \(min-width: 480px\) and \(max-width: 899px\)/);
    assert.match(css, /\[data-dock='bottom'\]/);
  });

  it('keeps the wide Confide backdrop transparent (no dim, no blur) while still covering the viewport', () => {
    const css = confideRightDockClearYinCss();
    const wide = css.slice(css.indexOf('@media (min-width: 900px)'));
    assert.match(wide, /#confide-to-yin-backdrop\.ft-overlay-backdrop \{\s*background: transparent;\s*backdrop-filter: none;\s*-webkit-backdrop-filter: none;/);
    assert.doesNotMatch(css, /pointer-events/);
    assert.doesNotMatch(css, /display:\s*none/);
  });

  it('keeps Esc closing the Confide card', () => {
    const confide = readFileSync(join(here, '../ui/ConfideToYinUI.js'), 'utf8');
    assert.match(confide, /event\.key === 'Escape'[\s\S]{0,200}this\.close\(\)/);
  });
});
