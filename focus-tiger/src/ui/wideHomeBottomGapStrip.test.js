/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wide home bottom 10px light strip: the wide CTA layout rule must target the
// CTA host (#ft-wide-home-ctas), never the bare class, because body carries the
// same state class (body.ft-wide-home-ctas). A bare class rule makes body a
// flex column with gap: 10px, which shrinks #app to viewport - 10px and lets
// the undimmed body background show as a light strip under late-night dim.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const wideSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

function ruleBody(src, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(?:^|\\n)\\s*' + escaped + '\\s*\\{([^}]*)\\}');
  const m = src.match(re);
  return m ? m[1] : null;
}

describe('wide home bottom gap strip', () => {
  it('body still receives the ft-wide-home-ctas state class on the wide home', () => {
    assert.match(wideSrc, /document\.body\.classList\.toggle\('ft-wide-home-ctas', showHome\);/);
  });

  it('the flex-column + 10px gap layout rule is scoped to #ft-wide-home-ctas', () => {
    const host = ruleBody(wideSrc, '#ft-wide-home-ctas');
    assert.ok(host, 'expected a #ft-wide-home-ctas layout rule');
    assert.match(host, /display:\s*flex;/);
    assert.match(host, /flex-direction:\s*column;/);
    assert.match(host, /gap:\s*10px;/);
  });

  it('no bare .ft-wide-home-ctas rule turns body into a flex column with a gap', () => {
    const bare = /(?:^|\n)\s*\.ft-wide-home-ctas\s*\{([^}]*)\}/g;
    for (const m of wideSrc.matchAll(bare)) {
      assert.doesNotMatch(m[1], /display:\s*flex/);
      assert.doesNotMatch(m[1], /gap:/);
    }
  });
});
