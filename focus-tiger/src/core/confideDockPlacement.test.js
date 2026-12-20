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
  CONFIDE_NARROW_MAX_PX,
  CONFIDE_WIDE_RAIL_MIN_PX,
  confideDockLeavesMidlineClear,
  confideDockPlacement,
  confidePanelDockPlacement
} from './confideDockPlacement.js';

describe('confideDockPlacement', () => {
  it('keeps narrow phones centered', () => {
    assert.equal(confideDockPlacement(375), 'center');
    assert.equal(confideDockPlacement(CONFIDE_NARROW_MAX_PX), 'center');
    assert.equal(confideDockLeavesMidlineClear('center'), false);
  });

  it('docks medium wide to the bottom strip', () => {
    assert.equal(confideDockPlacement(480), 'bottom');
    assert.equal(confideDockPlacement(700), 'bottom');
    assert.equal(confideDockPlacement(CONFIDE_WIDE_RAIL_MIN_PX - 1), 'bottom');
    assert.equal(confideDockLeavesMidlineClear('bottom'), true);
  });

  it('docks desktop wide to the right rail', () => {
    assert.equal(confideDockPlacement(CONFIDE_WIDE_RAIL_MIN_PX), 'right');
    assert.equal(confideDockPlacement(1280), 'right');
    assert.equal(confideDockLeavesMidlineClear('right'), true);
  });
});

describe('confidePanelDockPlacement (Confide card · T41 rail restored 2026-12-21)', () => {
  it('mirrors confideDockPlacement at every width', () => {
    for (const w of [320, 375, 479, 480, 700, 899, 900, 1280, 1440]) {
      assert.equal(confidePanelDockPlacement(w), confideDockPlacement(w), `width ${w}`);
    }
  });

  it('centers narrow phones', () => {
    assert.equal(confidePanelDockPlacement(375), 'center');
    assert.equal(confidePanelDockPlacement(CONFIDE_NARROW_MAX_PX), 'center');
  });

  it('docks medium wide to the bottom strip', () => {
    assert.equal(confidePanelDockPlacement(480), 'bottom');
    assert.equal(confidePanelDockPlacement(700), 'bottom');
    assert.equal(confidePanelDockPlacement(CONFIDE_WIDE_RAIL_MIN_PX - 1), 'bottom');
  });

  it('docks desktop wide to the right rail so Yin stays clear', () => {
    assert.equal(confidePanelDockPlacement(CONFIDE_WIDE_RAIL_MIN_PX), 'right');
    assert.equal(confidePanelDockPlacement(1280), 'right');
    assert.equal(confidePanelDockPlacement(1440), 'right');
    assert.equal(confideDockLeavesMidlineClear(confidePanelDockPlacement(1280)), true);
  });

  it('falls back to center for non-numeric widths', () => {
    assert.equal(confidePanelDockPlacement(undefined), 'center');
    assert.equal(confidePanelDockPlacement(Number.NaN), 'center');
  });
});
