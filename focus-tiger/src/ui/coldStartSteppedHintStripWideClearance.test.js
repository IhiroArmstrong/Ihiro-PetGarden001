/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  WIDE_CLEARANCE_MIN_WIDTH,
  computeHomeClearanceShift,
  computeSittingClearanceShift,
  rectsOverlap
} from './ColdStartSteppedHintStrip.js';

const rect = (left, top, right, bottom) => ({ left, top, right, bottom });

function moved(hint, shift) {
  return rect(hint.left + shift.dx, hint.top + shift.dy, hint.right + shift.dx, hint.bottom + shift.dy);
}

describe('stepped hint strip wide-screen clearance', () => {
  it('detects overlap and separation', () => {
    assert.equal(rectsOverlap(rect(524, 735, 916, 808), rect(572, 716, 868, 786)), true);
    assert.equal(rectsOverlap(rect(524, 794, 916, 834), rect(572, 716, 868, 786)), false);
    assert.equal(rectsOverlap(null, rect(0, 0, 1, 1)), false);
  });

  it('P1: home d2-reminder behind Begin Practice moves below it and above the journey strip', () => {
    // Measured at 1440x900 on home v2 after a finished sit.
    const begin = rect(572, 716, 868, 786);
    const journey = rect(35, 850, 1405, 877);
    const widenedHint = rect(420, 735, 1020, 775); // single line after widening
    const shift = computeHomeClearanceShift({ hint: widenedHint, begin, journey });
    assert.ok(shift);
    assert.equal(shift.mode, 'home-below-begin');
    const after = moved(widenedHint, shift);
    assert.equal(rectsOverlap(after, begin), false);
    assert.equal(rectsOverlap(after, journey), false);
    assert.ok(after.top >= begin.bottom + 8);
    assert.ok(after.bottom <= journey.top - 8);
    assert.equal((after.left + after.right) / 2, (begin.left + begin.right) / 2);
  });

  it('P1: clean home hint (no overlap) is left alone', () => {
    const shift = computeHomeClearanceShift({
      hint: rect(420, 794, 1020, 834),
      begin: rect(572, 716, 868, 786),
      journey: rect(35, 850, 1405, 877)
    });
    assert.equal(shift, null);
  });

  it('P2: sitting d1-rise overlapping Pause / Add 5 min moves below the controls row, clear of the top bar', () => {
    const controls = rect(638, 64, 802, 96);
    const twoLine = rect(510, 8, 930, 81);
    const shift = computeSittingClearanceShift({ hint: twoLine, controls, topbarBottom: 48 });
    assert.ok(shift);
    assert.equal(shift.mode, 'sit-below-controls');
    const after = moved(twoLine, shift);
    assert.equal(rectsOverlap(after, controls), false);
    assert.ok(after.top >= controls.bottom + 8);
    assert.ok(after.top >= 48 + 2);
  });

  it('sitting d1-rise parked as one line at y=8..45 under the 48px top bar moves below the controls row', () => {
    // Measured at 1440x900 while sitting: strip [349.5, 8, 1090.5, 45.4] could not be clicked.
    const controls = rect(638.1, 64, 801.9, 96);
    const oneLine = rect(349.5, 8, 1090.5, 45.4);
    const shift = computeSittingClearanceShift({ hint: oneLine, controls, topbarBottom: 48 });
    assert.ok(shift);
    assert.equal(shift.mode, 'sit-below-controls');
    const after = moved(oneLine, shift);
    assert.ok(after.top >= 104 - 0.01);
    assert.ok(after.top >= 50);
    assert.equal(rectsOverlap(after, controls), false);
    assert.equal(rectsOverlap(after, rect(0, 0, 1440, 48)), false);
    assert.equal((after.left + after.right) / 2, (controls.left + controls.right) / 2);
  });

  it('sitting hint already below the controls row and clear of the top bar is left alone', () => {
    const controls = rect(638, 64, 802, 96);
    const shift = computeSittingClearanceShift({ hint: rect(400, 104, 1040, 141), controls, topbarBottom: 48 });
    assert.equal(shift, null);
  });

  it('sitting clearance reads the top bar and only targets d1-rise', () => {
    const src = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
    assert.match(src, /#ft-home-v2-skeleton-topbar/);
    assert.match(src, /root\.dataset\?\.hintId === 'd1-rise'/);
  });

  it('clearance only applies on wide screens and keeps the inline-flow contract', () => {
    assert.equal(WIDE_CLEARANCE_MIN_WIDTH, 1100);
    const src = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
    assert.match(src, /applyWideClearance\(root\)/);
    assert.match(src, /translate\(/);
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/position:\s*(fixed|absolute)/.test(code), false);
    assert.equal(/z-index\s*:/i.test(code), false);
  });
});
