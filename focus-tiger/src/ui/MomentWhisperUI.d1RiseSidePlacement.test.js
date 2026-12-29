/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  resolveMomentWhisperD1SidePlacement,
  resolveMomentWhisperTop,
  WHISPER_BELOW_STEPPED_HINT_GAP_PX,
  WHISPER_D1_SIDE_INSET_PX
} from './MomentWhisperUI.js';

describe('MomentWhisperUI formal-sit D1 Rise side placement', () => {
  const hint = { top: 104, bottom: 141.4, left: 349.5, right: 1090.5 };
  const whisper = {
    baseTop: 104,
    height: 35.7,
    left: 633.5,
    right: 806.5,
    stageLeft: 308
  };

  it('parks the EN formal-sit whisper left of Yin and below the D1 hint', () => {
    const side = resolveMomentWhisperD1SidePlacement({
      hintId: 'd1-rise',
      hint,
      ...whisper
    });
    assert.ok(side);
    assert.equal(side.top, hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
    assert.equal(side.left, 308 + WHISPER_D1_SIDE_INSET_PX);
    const width = whisper.right - whisper.left;
    assert.ok(side.left + width < whisper.left);
    assert.ok(side.top >= hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
  });

  it('parks the JA formal-sit whisper the same way', () => {
    const jaHint = { top: 105, bottom: 142, left: 406, right: 1034 };
    const side = resolveMomentWhisperD1SidePlacement({
      hintId: 'd1-rise',
      hint: jaHint,
      baseTop: 104,
      height: 35.7,
      left: 649,
      right: 791,
      stageLeft: 308
    });
    assert.ok(side);
    assert.equal(side.top, jaHint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
    assert.ok(side.left + (791 - 649) < 649);
  });

  it('does not side-park a non D1 stepped hint', () => {
    const side = resolveMomentWhisperD1SidePlacement({
      hintId: 'd2-reminder',
      hint,
      ...whisper
    });
    assert.equal(side, null);
  });

  it('does not side-park when the capsule is already clear of the hint', () => {
    const side = resolveMomentWhisperD1SidePlacement({
      hintId: 'd1-rise',
      hint,
      ...whisper,
      baseTop: 160
    });
    assert.equal(side, null);
  });

  it('still computes a below-hint top, which formal-sit CSS !important used to ignore', () => {
    const r = resolveMomentWhisperTop({
      baseTop: 104,
      height: 35.7,
      left: 633.5,
      right: 806.5,
      topBarBottom: 48,
      steppedHint: hint
    });
    assert.equal(r.top, hint.bottom + WHISPER_BELOW_STEPPED_HINT_GAP_PX);
  });

  it('writes the side-park top with important so SC-04 cannot pin it back', () => {
    const src = readFileSync(new URL('./MomentWhisperUI.js', import.meta.url), 'utf8');
    assert.match(src, /setProperty\('top', nextTop \+ 'px', 'important'\)/);
    assert.match(src, /d1RiseSidePark/);
  });
});
