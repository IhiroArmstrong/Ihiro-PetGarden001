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

describe('home v2 · 375 top bar brand truncation (JA Sign-in width)', () => {
  it('keeps the prior narrow menu-slot drop so English/Chinese Samatia stays clear', () => {
    assert.ok(narrowStart > 0);
    assert.match(
      narrowBlock,
      /#ft-home-v2-topbar-menu-slot:not\(:has\(#ft-wide-more-btn:not\(\[hidden\]\)\)\) \{\s*display: none;/
    );
  });

  it('tightens narrow tools/group gaps so Japanese サインイン does not cover Samatia', () => {
    assert.match(
      narrowBlock,
      /#\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__tools,\s*body\.ft-home-layout-v2 #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__group \{\s*gap: 4px;/
    );
    assert.doesNotMatch(wideBlock, /\.ft-home-v2-topbar__tools,\s*body\.ft-home-layout-v2 #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__group \{\s*gap: 4px;/);
  });

  it('compacts unsigned Sign-in padding only on narrow widths', () => {
    assert.match(
      narrowBlock,
      /\[data-testid="ft-home-v2-topbar-sign-in"\]:not\(\.is-account\) \{\s*padding-left: 8px;\s*padding-right: 8px;/
    );
    assert.doesNotMatch(
      wideBlock,
      /\[data-testid="ft-home-v2-topbar-sign-in"\]:not\(\.is-account\)/
    );
  });

  it('slightly tightens narrow brand gap and wordmark letter-spacing', () => {
    assert.match(
      narrowBlock,
      /#\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__brand \{\s*gap: 8px;/
    );
    assert.match(
      narrowBlock,
      /#\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__wordmark \{\s*letter-spacing: 0;/
    );
  });

  it('adds no bare z-index in the narrow block for this fix', () => {
    assert.doesNotMatch(narrowBlock, /z-index:\s*\d/);
  });
});
