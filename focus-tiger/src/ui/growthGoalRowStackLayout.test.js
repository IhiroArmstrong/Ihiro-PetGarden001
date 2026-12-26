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
const src = readFileSync(join(here, 'GrowthJourneyDetailUI.js'), 'utf8');

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = src.match(new RegExp(escaped + '\\s*\\{([^}]*)\\}'));
  assert.ok(m, 'missing rule ' + selector);
  return m[1];
}

describe('Growth goal row stacks actions under full-width goal text', () => {
  it('goal item is a column so Mark done / Remove sit on the next row', () => {
    const item = rule('.growth-journey-detail__goals-item');
    assert.match(item, /flex-direction:\s*column/);
    assert.doesNotMatch(item, /justify-content:\s*space-between/);
  });

  it('goal text takes the full row width', () => {
    const text = rule('.growth-journey-detail__goals-text');
    assert.match(text, /width:\s*100%/);
    assert.match(text, /min-width:\s*0/);
  });

  it('actions stay grouped on their own row', () => {
    const actions = rule('.growth-journey-detail__goals-actions');
    assert.match(actions, /display:\s*flex/);
    assert.match(actions, /align-self:\s*flex-start/);
  });
});
