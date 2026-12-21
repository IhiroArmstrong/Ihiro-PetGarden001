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
const moreSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

describe('home v2 · wide Focusing ⋯ edge-recall stays reachable', () => {
  it('keeps the v2 edge-zone hidden outside edge-recall', () => {
    assert.match(
      topBarSrc,
      /body\.ft-home-layout-v2 #ft-wide-more \.ft-wide-more__edge-zone \{\s*display: none !important;/
    );
  });

  it('restores the edge hit zone while the wrap is edge-recall', () => {
    assert.match(
      topBarSrc,
      /body\.ft-home-layout-v2 #ft-wide-more\.is-edge-recall \.ft-wide-more__edge-zone \{\s*display: block !important;/
    );
  });

  it('makes the v2 wrap the containing block again during edge-recall', () => {
    assert.match(
      topBarSrc,
      /body\.ft-home-layout-v2 #ft-wide-more \{\s*position: static !important;/
    );
    assert.match(
      topBarSrc,
      /body\.ft-home-layout-v2 #ft-wide-more\.is-edge-recall \{\s*position: relative !important;/
    );
  });

  it('edge zone still reveals ⋯ on pointerenter while focusing', () => {
    assert.match(
      moreSrc,
      /\.ft-wide-more\.is-edge-recall \.ft-wide-more__edge-zone \{\s*pointer-events: auto;/
    );
    assert.match(moreSrc, /edgeZone\?\.addEventListener\('pointerenter'/);
  });
});
