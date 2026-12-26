/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T15c P2-1: on the Reflection card the d3-awaken stepped hint put Close /
// Don't show again beside the wrapped description, vertically centred on its
// second line ("Answer in a word or two, or simply let it | Close"). The
// description now owns a full-width row and the two links sit on their own row
// below it. Scoped to d3-awaken; #2711 wide-card visibility rules stay intact.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const stripSrc = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
const reflectionSrc = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');

function ruleBody(src, selector) {
  const at = src.indexOf(selector + ' {');
  if (at < 0) return null;
  const end = src.indexOf('}', at + selector.length + 2);
  return src.slice(at + selector.length + 2, end);
}

describe('Reflection T52 d3-awaken hint: Close / Don\'t show again on their own row', () => {
  it('gives the d3-awaken description a full-width row so the links wrap below it', () => {
    const body = ruleBody(stripSrc, '.${STEPPED_HINT_STRIP_CLASS}[data-hint-id="d3-awaken"] .ft-cssh-text');
    assert.ok(body, 'd3-awaken text row rule missing');
    assert.match(body, /flex:\s*1 1 100%/);
  });

  it('keeps the two links together at the end of the row below the description', () => {
    const body = ruleBody(stripSrc, '.${STEPPED_HINT_STRIP_CLASS}[data-hint-id="d3-awaken"] .ft-cssh-dismiss');
    assert.ok(body, 'd3-awaken dismiss rule missing');
    assert.match(body, /margin-left:\s*auto/);
    // DOM order unchanged: text, Close, Don't show again.
    const text = stripSrc.indexOf('root.appendChild(textEl)');
    const close = stripSrc.indexOf('root.appendChild(closeBtn)');
    const mute = stripSrc.indexOf('root.appendChild(muteBtn)');
    assert.ok(text > 0 && text < close && close < mute);
  });

  it('does not change the shared strip layout used by home / sitting hints', () => {
    const base = ruleBody(stripSrc, '.${STEPPED_HINT_STRIP_CLASS} .ft-cssh-text');
    assert.match(base, /flex:\s*1 1 200px/);
    const root = ruleBody(stripSrc, '.${STEPPED_HINT_STRIP_CLASS}');
    assert.match(root, /flex-wrap:\s*wrap/);
    assert.match(root, /align-items:\s*center/);
    // Wide clearance still widens other strips to a single line.
    assert.match(stripSrc, /setProperty\('flex-wrap', 'nowrap'\)/);
  });

  it('keeps the strip inline: no absolute positioning, no z-index, buttons stay buttons', () => {
    const code = stripSrc.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/position:\s*(fixed|absolute)/.test(code), false);
    assert.equal(/z-index\s*:/i.test(code), false);
    assert.match(stripSrc, /closeBtn\.setAttribute\('aria-label'/);
    assert.match(stripSrc, /root\.setAttribute\('role', 'status'\)/);
  });

  it('preserves #2711 wide-card room for the end check-in while it is mounted', () => {
    assert.match(reflectionSrc, /:has\(#awaken-check-in\) \{\s*max-height: min\(56vh, calc\(100dvh - 76px - 270px\)\) !important;/);
  });
});
