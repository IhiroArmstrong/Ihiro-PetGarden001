/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WIDE_MENU_MIN_VIEWPORT_WIDTH_PX } from './wideMenuRadialLayout.js';
import {
  COMPANION_WIDTH,
  COMPANION_WINDOW_MIN_WIDTH_PX,
  DEFAULT_WINDOW_LAYOUT_PREFS,
  MAIN_WINDOW_MIN_WIDTH_PX,
  isCompanionBounds,
  minimumSizeForWindowLayout,
  normalizeWindowLayoutPrefs,
  planWindowLayout
} from '../../desktop/windowLayout/windowLayoutPolicy.js';

describe('windowLayoutPolicy (src import)', () => {
  it('does not persist fullscreen as a startup layout', () => {
    assert.equal(DEFAULT_WINDOW_LAYOUT_PREFS.lastLayout, 'regular');
    assert.equal(normalizeWindowLayoutPrefs({ lastLayout: 'fullscreen' }).lastLayout, 'regular');
    assert.equal(isCompanionBounds({ width: 420, height: 720 }), true);
    const plan = planWindowLayout({
      action: 'fullscreen',
      isFullScreen: false,
      currentBounds: { width: 420, height: 720 }
    });
    assert.equal(plan.persist.lastLayout, 'companion');
  });

  it('keeps regular min width above the wide-chrome breakpoint and companion at 420', () => {
    assert.ok(MAIN_WINDOW_MIN_WIDTH_PX >= WIDE_MENU_MIN_VIEWPORT_WIDTH_PX);
    assert.equal(MAIN_WINDOW_MIN_WIDTH_PX, 520);
    assert.equal(COMPANION_WIDTH, 420);
    assert.ok(COMPANION_WINDOW_MIN_WIDTH_PX <= COMPANION_WIDTH);
    assert.equal(minimumSizeForWindowLayout('regular').width, 520);
    assert.equal(minimumSizeForWindowLayout('companion').width, 390);
    const toCompanion = planWindowLayout({
      action: 'companion',
      isFullScreen: false,
      currentBounds: { width: 1100, height: 760 },
      workArea: { x: 0, y: 0, width: 1440, height: 900 }
    });
    assert.equal(toCompanion.setBounds?.width, 420);
    assert.equal(toCompanion.setMinimumSize.width, 390);
    const toRegular = planWindowLayout({
      action: 'companion',
      isFullScreen: false,
      currentBounds: { width: 420, height: 720 }
    });
    assert.equal(toRegular.layout, 'regular');
    assert.equal(toRegular.setMinimumSize.width, 520);
  });
});
