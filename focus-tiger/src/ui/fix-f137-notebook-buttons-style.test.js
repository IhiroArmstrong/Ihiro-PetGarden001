/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-137 journey notebook ("Quiet adjustments on this device"): the
 * "Stop adjusting this" / "Forget this line" buttons had no CSS and rendered
 * as native browser buttons touching each other. They must use the warm
 * neutral secondary-pill style, with a wrapping flex row and a gap.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'GrowthJourneyDetailUI.js'), 'utf8');

function ruleBody(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(?:^|\\n)\\s*' + escaped + '\\s*\\{([^}]*)\\}');
  const m = src.match(re);
  return m ? m[1] : null;
}

describe('F-137 notebook action buttons style', () => {
  it('notebook buttons still use the shared notebook-btn class (copy/handlers untouched)', () => {
    assert.match(src, /correct\.className = 'growth-journey-detail__notebook-btn'/);
    assert.match(src, /forget\.className = 'growth-journey-detail__notebook-btn'/);
    assert.match(src, /actions\.className = 'growth-journey-detail__notebook-actions'/);
  });

  it('buttons are styled as warm neutral pills, not native defaults', () => {
    const body = ruleBody('.growth-journey-detail__notebook-btn');
    assert.ok(body, 'notebook-btn rule missing');
    assert.match(body, /appearance:\s*none/);
    assert.match(body, /font:\s*inherit/);
    assert.match(body, /padding:\s*\d+px\s+\d+px/);
    assert.match(body, /border-radius:\s*(999px|\d+px)/);
    assert.match(body, /border:\s*1px solid rgba\(44, 31, 20/);
    assert.match(body, /background:\s*rgba\(255, 248, 238/);
    assert.match(body, /color:\s*#2c1f14/);
    assert.match(body, /cursor:\s*pointer/);
  });

  it('buttons have hover, active and focus-visible states', () => {
    assert.ok(ruleBody('.growth-journey-detail__notebook-btn:hover'));
    assert.ok(ruleBody('.growth-journey-detail__notebook-btn:active'));
    const focus = ruleBody('.growth-journey-detail__notebook-btn:focus-visible');
    assert.ok(focus);
    assert.match(focus, /outline:\s*2px solid/);
  });

  it('actions row is a wrapping flex row with a gap', () => {
    const body = ruleBody('.growth-journey-detail__notebook-actions');
    assert.ok(body, 'notebook-actions rule missing');
    assert.match(body, /display:\s*flex/);
    assert.match(body, /flex-wrap:\s*wrap/);
    const gap = body.match(/gap:\s*(\d+)px/);
    assert.ok(gap && Number(gap[1]) >= 6, 'gap should be >= 6px');
    assert.match(body, /margin-top:\s*\d+px/);
  });
});
