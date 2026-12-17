/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const topBarSrc = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
const narrowStart = topBarSrc.indexOf('@media (max-width: 560px)');
const narrowBlock = topBarSrc.slice(narrowStart);
const wideBlock = topBarSrc.slice(0, narrowStart);

describe('home v2 · 375 top bar brand clip and Support Yin overlap', () => {
  it('drops the hidden wide ⋯ menu slot on narrow widths so the collapsed cluster does not cover "Samatia"', () => {
    assert.ok(narrowStart > 0);
    assert.match(
      narrowBlock,
      /#ft-home-v2-topbar-menu-slot:not\(:has\(#ft-wide-more-btn:not\(\[hidden\]\)\)\) \{\s*display: none;/
    );
    // Wide layout keeps the ⋯ slot.
    assert.doesNotMatch(wideBlock, /#ft-home-v2-topbar-menu-slot:not\(/);
  });

  it('keeps toggle + persist chips on row 1 of the narrow expanded bar', () => {
    assert.match(
      narrowBlock,
      /ft-home-v2-topbar-expanded #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__tools \{\s*flex-wrap: nowrap;/
    );
  });

  it('compacts the narrow expanded second row so the Messages bell stays on it', () => {
    assert.match(
      narrowBlock,
      /ft-home-v2-topbar-expanded #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__group--expand \{\s*gap: 3px;/
    );
    assert.match(
      narrowBlock,
      /group--expand \.ft-home-v2-topbar__chip \{\s*padding-left: 8px;\s*padding-right: 8px;/
    );
  });

  it('adds no bare z-index in the narrow block', () => {
    assert.doesNotMatch(narrowBlock, /z-index:\s*\d/);
  });
});
