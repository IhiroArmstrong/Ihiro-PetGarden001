/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression: 1280×800 home v2 — #ft-wide-more-menu (Preferences / Samatia)
// started at top 16px and covered the right-side top bar buttons, and the
// backdrop swallowed their clicks.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

function ruleBody(selectorFragment) {
  const idx = src.indexOf(selectorFragment);
  assert.notEqual(idx, -1, `missing selector: ${selectorFragment}`);
  const open = src.indexOf('{', idx);
  const close = src.indexOf('}', open);
  return src.slice(open + 1, close);
}

describe('wide more menu below home v2 top bar', () => {
  it('keeps the legacy base placement for non-v2 / phone', () => {
    const base = ruleBody('\n      .ft-wide-more__menu {');
    assert.match(base, /top: max\(16px, env\(safe-area-inset-top, 0px\)\);/);
    const backdrop = ruleBody('\n      .ft-wide-more__backdrop {');
    assert.match(backdrop, /inset: 0;/);
  });

  it('docks the menu below the 48px top bar on desktop and tablet v2', () => {
    const body = ruleBody(
      'body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu,'
    );
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop \.ft-wide-more__menu,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.ft-wide-more__menu \{/
    );
    assert.match(
      body,
      /top: calc\(\s*var\(--ft-v2-topbar-height, 48px\) \+ var\(--ft-v2-topbar-gap, 8px\)\s*\);/
    );
  });

  it('caps the menu height so its bottom stays inside the viewport', () => {
    const body = ruleBody(
      'body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu,'
    );
    assert.match(body, /100dvh - var\(--ft-v2-topbar-height, 48px\)/);
    assert.match(body, /100vh - var\(--ft-v2-topbar-height, 48px\)/);
    assert.match(src, /\.ft-wide-more__list \{[\s\S]*?overflow-y: auto;/);
  });

  it('starts the backdrop below the top bar so top bar buttons stay clickable', () => {
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop \.ft-wide-more__backdrop,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.ft-wide-more__backdrop \{\s*top: var\(--ft-v2-topbar-height, 48px\);/
    );
  });

  it('does not scope the change to the phone band', () => {
    assert.doesNotMatch(src, /ft-home-v2-phone [^{]*\.ft-wide-more__(menu|backdrop)/);
  });

  it('uses 56px as the group-sheet minimum top on wide v2', () => {
    assert.match(src, /const safeTop = this\._homeV2WideTopBarClearancePx\(\);/);
    const start = src.indexOf('_homeV2WideTopBarClearancePx() {');
    assert.notEqual(start, -1);
    const fn = src.slice(start, src.indexOf('\n  }', start));
    assert.match(fn, /ft-home-v2-desktop/);
    assert.match(fn, /ft-home-v2-tablet/);
    assert.match(fn, /return 56;/);
    assert.match(fn, /return 16;/);
  });
});
