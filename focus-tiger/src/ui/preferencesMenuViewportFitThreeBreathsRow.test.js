/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression: Testie T47 P2-2 — 1440×900 home v2, opening Preferences from the
// top-bar gear cut the bottom "Three Breaths shortcut" row in half (row bottom
// ~901, list edge ~871) on first open.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

const WIDE_MENU =
  /body\.ft-home-layout-v2\.ft-home-v2-desktop \.ft-wide-more__menu,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.ft-wide-more__menu \{([\s\S]*?)\n\s*\}/g;

function wideMenuBodies() {
  return [...src.matchAll(WIDE_MENU)].map((m) => m[1]);
}

function ruleBody(selectorFragment) {
  const idx = src.indexOf(selectorFragment);
  assert.notEqual(idx, -1, `missing selector: ${selectorFragment}`);
  const open = src.indexOf('{', idx);
  const close = src.indexOf('}', open);
  return src.slice(open + 1, close);
}

describe('Preferences catalog viewport fit at 1440×900 (T47 P2-2)', () => {
  it('keeps the wide v2 sheet capped 16px above the viewport bottom', () => {
    const bodies = wideMenuBodies();
    assert.ok(bodies.length >= 1, 'wide v2 menu rule missing');
    const capped = bodies.find((b) => /max-height:/.test(b));
    assert.ok(capped, 'wide v2 menu max-height missing');
    assert.match(
      capped,
      /100dvh - var\(--ft-v2-topbar-height, 48px\) - var\(--ft-v2-topbar-gap, 8px\) -\s*16px/
    );
    assert.match(
      capped,
      /100vh - var\(--ft-v2-topbar-height, 48px\) - var\(--ft-v2-topbar-gap, 8px\) -\s*16px/
    );
    assert.match(src, /\.ft-wide-more__menu \{[\s\S]*?overflow: hidden;/);
    assert.match(src, /\.ft-wide-more__list \{[\s\S]*?overflow-y: auto;/);
  });

  it('tightens wide v2 catalog rows from 10px to 8px vertical padding', () => {
    const body = ruleBody(
      'body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu .ft-pref-row,'
    );
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop \.ft-wide-more__menu \.ft-pref-row,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.ft-wide-more__menu \.ft-pref-row \{/
    );
    assert.match(body, /padding-top: 8px !important;/);
    assert.match(body, /padding-bottom: 8px !important;/);
    // Base row padding stays the shared 10px for non-v2 / phone shells.
    assert.match(
      src,
      /\.ft-wide-more__menu \.ft-pref-row \{[\s\S]*?padding: 10px 12px !important;/
    );
  });

  it('tightens wide v2 group labels slightly', () => {
    const idx = src.indexOf(
      'body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu .ft-pref-card__label,'
    );
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-tablet \.ft-wide-more__menu \.ft-pref-card__label \{/
    );
    assert.notEqual(idx, -1, 'wide v2 scoped card label rule missing');
    const body = src.slice(src.indexOf('{', idx), src.indexOf('}', idx));
    assert.match(body, /padding-top: 6px;/);
    assert.match(body, /padding-bottom: 1px;/);
  });

  it('ends the wide v2 list in the gap after the Three Breaths row', () => {
    const inset = wideMenuBodies().find((b) => /padding-bottom:/.test(b));
    assert.ok(inset, 'wide v2 menu bottom inset override missing');
    const px = Number(/padding-bottom:\s*(\d+)px;/.exec(inset)[1]);
    // Measured: list edge 871 → 855 with 28px; needs ≥ 16px extra over the
    // base 12px so the edge lands between Three Breaths (~849) and the next row (~859).
    assert.ok(px >= 26 && px <= 30, `unexpected bottom inset ${px}px`);
  });

  it('does not scope the compact catalog rules to the phone band', () => {
    assert.doesNotMatch(
      src,
      /ft-home-v2-phone [^{]*\.ft-wide-more__(menu|list)[^{]*\{/
    );
    assert.doesNotMatch(src, /ft-home-v2-phone[^{]*\.ft-pref-row/);
  });
});
