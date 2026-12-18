/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, 'ImmersivePresenceUI.js'), 'utf8');

function ruleBody(selectorPattern) {
  const re = new RegExp(selectorPattern + '\\s*\\{([^}]*)\\}');
  const m = src.match(re);
  return m ? m[1] : null;
}

function bottomPx(body) {
  const m = body && body.match(/bottom:\s*calc\((\d+)px/);
  return m ? Number(m[1]) : null;
}

// Measured on origin/develop 87faf838 while sitting (Rise = #btn-focus):
// 1280x800 Rise top is 100.2px above the viewport bottom; 768x1024 same.
const RISE_TOP_FROM_BOTTOM_PX = 100;
const IMMERSIVE_ROW_HEIGHT_PX = 34;

describe('ImmersivePresenceUI clears Rise on Home Layout v2 desktop/tablet', () => {
  it('lifts #immersive-presence on v2 desktop and tablet, excluding the narrow shell', () => {
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop:not\(\.ft-narrow-shell\) \.immersive-presence,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet:not\(\.ft-narrow-shell\) \.immersive-presence\s*\{/,
    );
  });

  it('v2 desktop/tablet bottom leaves >= 12px between the row and Rise top', () => {
    const body = ruleBody(
      'body\\.ft-home-layout-v2\\.ft-home-v2-tablet:not\\(\\.ft-narrow-shell\\) \\.immersive-presence',
    );
    assert.ok(body, 'v2 desktop/tablet rule missing');
    const px = bottomPx(body);
    assert.ok(px !== null, 'expected px bottom');
    assert.ok(
      px >= RISE_TOP_FROM_BOTTOM_PX + 12,
      `expected bottom >= ${RISE_TOP_FROM_BOTTOM_PX + 12}px, got ${px}px`,
    );
    // Do not lift so far that the row climbs into the Yin stage band.
    assert.ok(px <= 140, `expected bottom <= 140px, got ${px}px`);
    assert.ok(IMMERSIVE_ROW_HEIGHT_PX > 0);
  });

  it('keeps the legacy base bottom (32px + 52px) for non-v2 layouts', () => {
    const body = ruleBody('\\n\\s*\\.immersive-presence');
    assert.ok(body, 'base rule missing');
    assert.match(
      body,
      /bottom:\s*calc\(32px \+ 52px \+ env\(safe-area-inset-bottom, 0px\)\)/,
    );
  });

  it('keeps the narrow-shell 88px bottom unchanged', () => {
    const body = ruleBody('body\\.ft-narrow-shell \\.immersive-presence');
    assert.ok(body, 'narrow rule missing');
    assert.equal(bottomPx(body), 88);
  });

  it('declares the v2 lift after the narrow rule and still excludes narrow', () => {
    const narrowIdx = src.indexOf('body.ft-narrow-shell .immersive-presence');
    const v2Idx = src.indexOf('body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell)');
    assert.ok(narrowIdx > 0 && v2Idx > narrowIdx);
  });

  it('introduces no bare z-index literal', () => {
    const block = src.slice(
      src.indexOf('Home Layout v2 desktop/tablet: Rise'),
      src.indexOf('Quiet stage: hide secondary chrome'),
    );
    assert.ok(block.length > 0);
    assert.doesNotMatch(block, /z-index\s*:/);
    assert.match(src, /z-index: \$\{Z\.DOCK\}/);
  });
});
