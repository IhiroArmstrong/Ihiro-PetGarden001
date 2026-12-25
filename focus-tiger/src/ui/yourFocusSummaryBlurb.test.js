/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Your Focus: the selected stage's lifestyle blurb stays on the home summary.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import slice from '../locales/slices/growth-journey-your-focus.json' with { type: 'json' };

const src = readFileSync(
  fileURLToPath(new URL('./homeLayoutV2YourFocusPicker.js', import.meta.url)),
  'utf8'
);

function summaryHtmlSource() {
  const start = src.indexOf('function summaryHtml(');
  assert.ok(start >= 0, 'summaryHtml exists');
  const end = src.indexOf('\n}\n', start);
  return src.slice(start, end);
}

describe('Your Focus summary keeps the lifestyle blurb', () => {
  it('renders the stage blurb key in the selected summary', () => {
    const body = summaryHtmlSource();
    assert.match(body, /GROWTH_JOURNEY_FOCUS_BLURB_/);
    assert.match(body, /ft-your-focus-current-blurb/);
    // Unselected branch returns the prompt before any blurb is built.
    const promptAt = body.indexOf('YOUR_FOCUS_PROMPT');
    const blurbAt = body.indexOf('GROWTH_JOURNEY_FOCUS_BLURB_');
    assert.ok(promptAt >= 0 && promptAt < blurbAt);
    assert.match(body, /if \(!focusStage\) \{\s*return/);
  });

  it('blurb wraps and does not switch the root to a fixed height', () => {
    assert.match(
      src,
      /\.ft-your-focus-current-blurb \{[^}]*overflow-wrap:\s*anywhere/
    );
    assert.match(src, /\.ft-your-focus-root \{[^}]*flex:\s*0 0 auto/);
  });

  it('has the trilingual blurb copy, e.g. Integrated', () => {
    const expect = {
      en: 'Let awareness and inner growth settle naturally into daily life.',
      zh: '让觉察和内在成长自然融入生活。',
      ja: '気づきと内なる成長を、暮らしに自然と溶け込ませる。'
    };
    for (const [loc, text] of Object.entries(expect)) {
      assert.equal(slice[loc].GROWTH_JOURNEY_FOCUS_BLURB_INTEGRATED, text);
    }
  });
});
