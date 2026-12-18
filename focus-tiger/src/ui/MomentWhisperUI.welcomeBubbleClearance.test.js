/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  resolveMomentWhisperTop,
  WHISPER_BELOW_BUBBLE_GAP_PX,
  WELCOME_BUBBLE_ID
} from './MomentWhisperUI.js';

const TAIL = 6;

describe('MomentWhisperUI placement vs welcome speech bubble', () => {
  it('targets the flower-blow welcome bubble id', () => {
    assert.equal(WELCOME_BUBBLE_ID, 'flower-blow-welcome-bubble');
  });

  it('375x812: capsule overlapping the welcome bubble moves below it', () => {
    // Baseline 87faf838: whisper 74–110, bubble 66–209 at 375x812.
    const r = resolveMomentWhisperTop({
      baseTop: 74,
      height: 36,
      left: 101,
      right: 274,
      topBarBottom: 48,
      bubble: { top: 66, bottom: 209, left: 77, right: 298 }
    });
    assert.equal(r.shiftedBelowBubble, true);
    assert.equal(r.top, 209 + TAIL + WHISPER_BELOW_BUBBLE_GAP_PX);
    assert.ok(r.top >= 209 + TAIL, 'capsule top is below bubble tail');
  });

  it('375x812: without a welcome bubble the capsule keeps its base top below the top bar', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 66,
      height: 36,
      left: 101,
      right: 274,
      topBarBottom: 48,
      bubble: null
    });
    assert.equal(r.shiftedBelowBubble, false);
    assert.equal(r.top, 66);
  });

  it('1280x800: capsule inside the 48px top bar drops below the bar when no bubble', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 12,
      height: 34,
      left: 580,
      right: 700,
      topBarBottom: 48,
      bubble: null
    });
    assert.equal(r.top, 56);
    assert.equal(r.shiftedBelowBubble, false);
  });

  it('1280x800: capsule below the bar but overlapping the bubble moves below the bubble', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 12,
      height: 34,
      left: 580,
      right: 700,
      topBarBottom: 48,
      bubble: { top: 56, bottom: 150, left: 530, right: 750 }
    });
    assert.equal(r.shiftedBelowBubble, true);
    assert.equal(r.top, 150 + TAIL + WHISPER_BELOW_BUBBLE_GAP_PX);
  });

  it('bubble that does not overlap horizontally is ignored', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 66,
      height: 36,
      left: 10,
      right: 60,
      topBarBottom: 48,
      bubble: { top: 66, bottom: 209, left: 77, right: 298 }
    });
    assert.equal(r.shiftedBelowBubble, false);
    assert.equal(r.top, 66);
  });

  it('bubble already fully above the capsule is ignored', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 240,
      height: 36,
      left: 101,
      right: 274,
      topBarBottom: null,
      bubble: { top: 66, bottom: 209, left: 77, right: 298 }
    });
    assert.equal(r.shiftedBelowBubble, false);
    assert.equal(r.top, 240);
  });

  it('no top bar and no bubble leaves the base placement untouched', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 12,
      height: 34,
      left: 580,
      right: 700,
      topBarBottom: null,
      bubble: null
    });
    assert.deepEqual(r, { top: 12, shiftedBelowBubble: false });
  });
});

