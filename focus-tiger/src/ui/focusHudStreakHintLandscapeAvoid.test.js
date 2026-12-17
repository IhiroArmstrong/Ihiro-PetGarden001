/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avoidLandscapeSuggestForStreakHint } from './focusHudStreakHintLandscapeAvoid.js';

const here = dirname(fileURLToPath(import.meta.url));

// Measured on 375×812 /?product=1 after closing Messages (baseline 8e921635).
const landscape375 = { left: 94, top: 64, right: 282, bottom: 175, width: 188, height: 111 };
const streakBubble375 = { left: 63, top: 63, width: 300, height: 45 };

describe('focus-hud-streak hint avoids the landscape suggestion card', () => {
  it('moves the overlapping 375 streak bubble just below the landscape card', () => {
    const moved = avoidLandscapeSuggestForStreakHint({
      hintId: 'focus-hud-streak',
      ...streakBubble375,
      landscape: landscape375,
      viewportHeight: 812
    });
    assert.ok(moved, 'expected the overlapping bubble to be moved');
    assert.equal(moved.top, landscape375.bottom + 10);
    assert.equal(moved.tip, 'top');
    assert.ok(moved.top >= landscape375.bottom, 'bubble top must be below the card');
  });

  it('leaves the bubble alone when the landscape card is not visible', () => {
    assert.equal(
      avoidLandscapeSuggestForStreakHint({
        hintId: 'focus-hud-streak',
        ...streakBubble375,
        landscape: null,
        viewportHeight: 812
      }),
      null
    );
    assert.equal(
      avoidLandscapeSuggestForStreakHint({
        hintId: 'focus-hud-streak',
        ...streakBubble375,
        landscape: { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 },
        viewportHeight: 812
      }),
      null
    );
  });

  it('leaves a non-overlapping streak bubble (wide desktop, right of the streak) alone', () => {
    assert.equal(
      avoidLandscapeSuggestForStreakHint({
        hintId: 'focus-hud-streak',
        left: 291,
        top: 76,
        width: 300,
        height: 45,
        landscape: landscape375,
        viewportHeight: 800
      }),
      null
    );
  });

  it('does not move other hints', () => {
    assert.equal(
      avoidLandscapeSuggestForStreakHint({
        hintId: 'focus-hud-progress',
        ...streakBubble375,
        landscape: landscape375,
        viewportHeight: 812
      }),
      null
    );
  });

  it('does not move when there is no room below the card', () => {
    assert.equal(
      avoidLandscapeSuggestForStreakHint({
        hintId: 'focus-hud-streak',
        ...streakBubble375,
        landscape: landscape375,
        viewportHeight: 200
      }),
      null
    );
  });

  it('OnboardingHintsUI._positionBubble applies the avoidance for the streak hint', () => {
    const src = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    assert.match(src, /avoidLandscapeSuggestForStreakHint/);
    const body = src.slice(src.indexOf('  _positionBubble(hintId) {'));
    const call = body.indexOf('avoidLandscapeSuggestForStreakHint({');
    const clamp = body.indexOf('left = Math.max(12, Math.min(left, vw - br.width - 12));');
    const tipSet = body.indexOf('bubble.tip = ');
    assert.ok(call > clamp && clamp >= 0, 'avoidance runs after viewport clamping');
    assert.ok(call < tipSet, 'avoidance runs before the tip side is written');
  });
});
