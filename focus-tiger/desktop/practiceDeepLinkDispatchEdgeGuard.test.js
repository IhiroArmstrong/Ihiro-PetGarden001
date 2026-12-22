/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/practiceDeepLinkDispatch.js: open-url classifier and load URL builder.
// Pure Node.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyDesktopDeepLink, desktopPracticeLoadUrl } from './practiceDeepLinkDispatch.js';

const link = (q) => 'focus-tiger://app/?' + q;

describe('practiceDeepLinkDispatch classifier edge guard', () => {
  it('classifies non-string, empty and foreign inputs as foreign without throwing', () => {
    for (const v of [undefined, null, 0, 42, {}, [], true, Symbol('x'), '', '   ', 'https://app/?start=sit&min=5', 'focus-tiger://evil/?start=sit&min=5', 'javascript:alert(1)', 'file:///etc/passwd']) {
      assert.doesNotThrow(() => classifyDesktopDeepLink(v));
      assert.deepEqual(classifyDesktopDeepLink(v), { kind: 'foreign', search: '' }, String(typeof v));
    }
  });

  it('does not throw URIError on malformed percent-encoding and never treats it as practice', () => {
    for (const q of ['%E0%A4%A', '%', 'start=%E0%A4%A&min=5', 'start=sit&min=%E0%A4%A', 'practiceShare=%E0%A4%A', 'start=%zz&min=5']) {
      let out;
      assert.doesNotThrow(() => { out = classifyDesktopDeepLink(link(q)); }, q);
      assert.notEqual(out.kind, 'practice', q);
      assert.notEqual(out.kind, 'practiceShare', q);
      assert.notEqual(out.kind, 'foreign', q);
    }
    assert.equal(classifyDesktopDeepLink(link('start=%E0%A4%A&min=5')).kind, 'discard');
    assert.equal(classifyDesktopDeepLink(link('start=sit&min=%E0%A4%A')).kind, 'discard');
    assert.equal(classifyDesktopDeepLink(link('practiceShare=%E0%A4%A')).kind, 'open');
  });

  it('accepts whitelisted starts with allowed minutes, case and surrounding spaces normalized', () => {
    assert.deepEqual(classifyDesktopDeepLink(link('product=1&start=sit&min=5')).intent, { start: 'sit', minutes: 5 });
    assert.deepEqual(classifyDesktopDeepLink(link('start=SIT&min=5')).intent, { start: 'sit', minutes: 5 });
    assert.deepEqual(classifyDesktopDeepLink(link('start=%20sit%20&min=%205%20')).intent, { start: 'sit', minutes: 5 });
    assert.deepEqual(classifyDesktopDeepLink(link('start=%73it&min=%35')).intent, { start: 'sit', minutes: 5 });
    assert.deepEqual(classifyDesktopDeepLink(link('start=breath&min=1')).intent, { start: 'breath', minutes: 1 });
    assert.deepEqual(classifyDesktopDeepLink(link('start=micro&min=20')).intent, { start: 'micro', minutes: 20 });
  });

  it('discards unknown routes and invalid minutes when start is present', () => {
    for (const q of ['start=breath&min=5', 'start=walk&min=5', 'start=sit', 'start=sit&min=', 'start=sit&min=0', 'start=sit&min=-5', 'start=sit&min=5.5', 'start=sit&min=1e1', 'start=sit&min=7', 'start=sit&min=99999999999999999999', 'start=__proto__&min=5', 'start=constructor&min=5', 'start=toString&min=5']) {
      assert.equal(classifyDesktopDeepLink(link(q)).kind, 'discard', q);
    }
  });

  it('uses the first value of duplicate params', () => {
    assert.equal(classifyDesktopDeepLink(link('start=sit&start=hack&min=5')).kind, 'practice');
    assert.equal(classifyDesktopDeepLink(link('start=hack&start=sit&min=5')).kind, 'discard');
    assert.deepEqual(classifyDesktopDeepLink(link('start=sit&min=5&min=999')).intent, { start: 'sit', minutes: 5 });
  });

  it('opens the shell for missing / empty start, lone min and malformed share ids', () => {
    for (const q of ['', 'product=1', 'min=5', 'start=&min=5', 'start=%20&min=5', 'practiceShare=abc', 'practiceShare=abcdefghij!', 'practiceShare=' + 'a'.repeat(33), 'practiceShare=' + 'a'.repeat(9)]) {
      assert.equal(classifyDesktopDeepLink(link(q)).kind, 'open', q);
    }
  });

  it('classifies a valid practiceShare id, but a valid practice start wins and checkout wins over all', () => {
    assert.equal(classifyDesktopDeepLink(link('practiceShare=abcdefghij')).kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink(link('practiceShare=ABCDEFGHIJ12&start=')).kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink(link('practiceShare=abcdefghij&start=sit&min=5')).kind, 'practice');
    assert.equal(classifyDesktopDeepLink(link('practiceShare=abcdefghij&start=walk')).kind, 'discard');
    assert.equal(classifyDesktopDeepLink(link('product=1&pro_session=cs_test_1')).kind, 'checkout');
    assert.equal(classifyDesktopDeepLink(link('pro_session=cs_test_1&start=sit&min=5')).kind, 'checkout');
  });

  it('keeps the original query string for the renderer hop', () => {
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?product=1&start=sit&min=5#frag').search, '?product=1&start=sit&min=5');
  });
});

describe('practiceDeepLinkDispatch load URL builder', () => {
  it('stays on the packaged custom origin in production and loopback in dev', () => {
    assert.equal(desktopPracticeLoadUrl('?product=1&start=sit&min=5'), 'focus-tiger://app/index.html?product=1&start=sit&min=5');
    assert.equal(desktopPracticeLoadUrl('product=1', { isDev: true }), 'http://127.0.0.1:5173/?product=1');
    assert.equal(desktopPracticeLoadUrl('product=1', {}), 'focus-tiger://app/index.html?product=1');
  });

  it('handles empty and non-string search without throwing', () => {
    for (const s of [undefined, null, '', '?']) {
      assert.equal(desktopPracticeLoadUrl(s), 'focus-tiger://app/index.html?');
    }
    assert.equal(desktopPracticeLoadUrl(12), 'focus-tiger://app/index.html?12');
  });

  it('cannot be pushed off the desktop origin by a crafted query', () => {
    for (const s of ['//evil.com/', 'https://evil.com', '@evil.com', '\\evil.com', '%2F%2Fevil.com']) {
      const u = new URL(desktopPracticeLoadUrl(s));
      assert.equal(u.protocol, 'focus-tiger:', s);
      assert.equal(u.host, 'app', s);
      assert.equal(u.pathname, '/index.html', s);
    }
  });
});
