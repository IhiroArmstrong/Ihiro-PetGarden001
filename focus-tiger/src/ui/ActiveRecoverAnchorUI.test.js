/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ActiveRecoverAnchorUI.js'), 'utf8');

test('cooldown re-tap is wired to onCooldownTap (not a silent return)', () => {
  assert.match(src, /onCooldownTap/);
  assert.match(src, /this\.handlers\.onCooldownTap\?\.\(\)/);
  assert.equal(
    src.includes('if (!this._focusing || this._cooldown) return'),
    false,
    'cooldown must not silently swallow the click'
  );
});

test('cooldown hides glow and hint but keeps an invisible hit', () => {
  assert.match(src, /is-cooldown/);
  assert.match(src, /this\.glow\.hidden = cooling/);
  assert.match(src, /this\.hint\.hidden = cooling/);
  assert.match(src, /this\.root\.hidden = !focusing/);
  assert.match(src, /isHitArmed/);
});

test('recover hint sits near Yin, not in the Fullscreen companion bottom band', () => {
  assert.match(src, /top: 50%/);
  assert.match(src, /bottom: auto/);
  assert.equal(src.includes('top: 64%'), false);
  assert.equal(src.includes('homeClearanceBottomCss'), false);
});

test('recover hint contrast stays readable on the glow (not robe-grey ghost alpha)', () => {
  const colors = [...src.matchAll(/color:\s*rgba\(\s*62,\s*46,\s*32,\s*(0\.\d+)\s*\)/g)];
  assert.ok(colors.length >= 2, 'desktop + 375 must set the readable brown');
  for (const [, alpha] of colors) {
    assert.ok(Number(alpha) >= 0.72, `hint alpha ${alpha} must stay >= 0.72`);
  }
  assert.equal(src.includes('0.38'), false);
  assert.equal(src.includes('0.34'), false);
});

test('recover hint wears a restrained warm-paper frosted pill so it reads over the robe', () => {
  const hintBlock = src.slice(
    src.indexOf('.active-recover-anchor__hint {'),
    src.indexOf('@media (max-width: 479px)')
  );
  assert.match(hintBlock, /background:\s*rgba\(\s*255,\s*252,\s*245,\s*0\.8\d?\s*\)/);
  assert.match(hintBlock, /backdrop-filter:\s*blur\(/);
  assert.match(hintBlock, /border-radius:\s*999px/);
  assert.match(hintBlock, /border:\s*1px solid rgba\(/);
  assert.match(hintBlock, /width:\s*max-content/);
  // Pill must not steal taps from Yin: the hint stays click-through.
  assert.match(hintBlock, /pointer-events:\s*none/);
  // Placement intent unchanged: near Yin at top 50%, centered.
  assert.match(hintBlock, /top:\s*50%/);
  assert.match(hintBlock, /left:\s*50%/);
  assert.match(hintBlock, /transform:\s*translateX\(-50%\)/);
  // No new fixed layer, so Z_INDEX.md stays untouched.
  assert.equal(src.includes('position: fixed'), false);
});

test('recover hit target geometry is unchanged by the hint pill', () => {
  const hitBlock = src.slice(
    src.indexOf('.active-recover-anchor__hit {'),
    src.indexOf('.active-recover-anchor.is-cooldown .active-recover-anchor__hit {')
  );
  assert.match(hitBlock, /top:\s*46%/);
  assert.match(hitBlock, /width:\s*min\(220px, 52vw\)/);
  assert.match(hitBlock, /height:\s*min\(260px, 38vh\)/);
  assert.match(hitBlock, /pointer-events:\s*auto/);
});
