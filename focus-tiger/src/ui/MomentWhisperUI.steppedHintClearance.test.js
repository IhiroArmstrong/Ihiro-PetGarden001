/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  resolveMomentWhisperTop,
  STEPPED_HINT_STRIP_SELECTOR,
  WHISPER_BELOW_STEPPED_HINT_GAP_PX
} from './MomentWhisperUI.js';

describe('MomentWhisperUI placement vs cold-start stepped hint', () => {
  it('looks up the stepped hint strip without owning it', () => {
    assert.equal(STEPPED_HINT_STRIP_SELECTOR, '.ft-cold-start-stepped-hint');
  });

  it('1440x900 Arrival notice: capsule overlapping the hint strip moves below it', () => {
    // Measured before the fix, welcome bubble absent:
    // whisper [660.6, 56, 779.4, 91.7], hint strip [510, 8, 930, 89.1],
    // "Don't show again" [522, 59.7, 624.1, 81.1].
    const hint = { top: 8, bottom: 89.1, left: 510, right: 930 };
    const r = resolveMomentWhisperTop({
      baseTop: 56,
      height: 35.7,
      left: 620,
      right: 820,
      topBarBottom: 48,
      bubble: null,
      steppedHint: hint
    });
    assert.equal(r.top, hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
    assert.ok(r.top >= hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
    const mute = { top: 59.7, bottom: 81.1, left: 522, right: 624.1 };
    const capsuleBottom = r.top + 35.7;
    const overlapsMute =
      820 > mute.left && 620 < mute.right && capsuleBottom > mute.top && r.top < mute.bottom;
    assert.equal(overlapsMute, false);
  });

  it('does not move the capsule when the hint strip is absent', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 56,
      height: 35.7,
      left: 660.6,
      right: 779.4,
      topBarBottom: 48,
      steppedHint: null
    });
    assert.equal(r.top, 56);
  });

  it('does not move the capsule when it is already below the hint strip', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 146.5,
      height: 35.7,
      left: 660.6,
      right: 779.4,
      topBarBottom: 48,
      steppedHint: { top: 8, bottom: 89.1, left: 510, right: 930 }
    });
    assert.equal(r.top, 146.5);
  });

  it('ignores a hint strip that does not overlap horizontally', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 56,
      height: 36,
      left: 20,
      right: 120,
      topBarBottom: 48,
      steppedHint: { top: 8, bottom: 89.1, left: 510, right: 930 }
    });
    assert.equal(r.top, 56);
  });
  it('Arrival keeps the stepped hint clickable and does not treat it as outside dismiss', () => {
    const src = readFileSync(new URL('./ArrivalPracticeUI.js', import.meta.url), 'utf8');
    assert.match(src, /body:has\(#arrival-practice\) \.ft-cold-start-stepped-hint/);
    assert.match(src, /pointer-events: auto;/);
    assert.match(src, /target\.closest\("\.ft-cold-start-stepped-hint"\)/);
  });
});
