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
const src = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');

describe('Confide reply auto-scroll targets the body scroll container', () => {
  it('body is the overflow-y scroll container and root clips', () => {
    assert.match(src, /\.confide-to-yin__body \{\s*flex: 1 1 auto;\s*min-height: 0;\s*overflow-x: hidden;\s*overflow-y: auto;/);
    assert.match(src, /this\.root\.append\(this\.titleEl, this\.bodyEl, this\.actions\);/);
  });

  it('_scrollReplyIntoView scrolls bodyEl to the reply, not to the bottom', () => {
    const start = src.indexOf('_scrollReplyIntoView() {');
    assert.ok(start > 0);
    const block = src.slice(start, src.indexOf('\n  }\n', start));
    assert.match(block, /const body = this\.bodyEl;/);
    assert.match(block, /body\.scrollHeight > body\.clientHeight/);
    assert.match(block, /this\._scrollBodyToReply\(body\);/);
    assert.doesNotMatch(block, /body\.scrollTop = body\.scrollHeight;/);
  });
});
