/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wide Messages panel vs idle "Try touching or tapping Yin's head" hint bubble.
 *
 * Root cause: the Messages glass card is translucent and the hint bubble is
 * centred on Yin, so the bubble poked out past the card's left edge and showed
 * through it. The idle-tap overlay contract lists Messages as blocking, but
 * `inAppNotificationCenterOpen` is never written into the live overlay
 * snapshot, so the hint stayed visible. Fix: hide only the hint bubble with a
 * `:has()` rule while the Messages panel is open.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const anchorSrc = readFileSync(join(here, 'IdleYinTapAnchorUI.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'InAppNotificationCenterUI.js'), 'utf8');

const RULE =
  /body:has\(#in-app-notification-center-panel\.is-open:not\(\[hidden\]\)\)\s*\.idle-yin-tap-anchor__hint\s*\{\s*display:\s*none\s*!important;\s*\}/;

test('Messages open hides the idle Yin hint bubble (no left poke-out, no bleed-through)', () => {
  assert.match(anchorSrc, RULE);
});

test('rule keys off the real Messages panel id and its open/close state', () => {
  assert.match(panelSrc, /this\.root\.id = 'in-app-notification-center-panel'/);
  // open(): shown + is-open; close(): hidden + is-open removed → :has() stops matching and the hint returns.
  assert.match(panelSrc, /open\(\) \{[\s\S]*?this\.root\.hidden = false;[\s\S]*?this\.root\.classList\.add\('is-open'\)/);
  assert.match(panelSrc, /close\(\) \{[\s\S]*?this\.root\.hidden = true;[\s\S]*?this\.root\.classList\.remove\('is-open'\)/);
});

test('fix only hides the hint bubble, not the tap hit or the whole anchor', () => {
  const m = anchorSrc.match(RULE);
  assert.ok(m);
  assert.doesNotMatch(m[0], /idle-yin-tap-anchor__hit/);
  assert.doesNotMatch(m[0], /#idle-yin-tap-anchor\b/);
  // The hint keeps its own hidden-attribute visibility logic untouched.
  assert.match(anchorSrc, /this\.hint\.hidden = !on/);
});
