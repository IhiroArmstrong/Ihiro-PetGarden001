/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 375 portrait: `#ft-landscape-suggest` (body-level, z 16) must step aside
 * while Messages / the narrow Sit options drawer / overlay-backed panels are
 * open, and must not touch the JS-owned `hidden` attribute that carries
 * Got it persistence and the #2138 welcome-bubble defer.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const src = readFileSync(new URL('./LandscapeSuggestUI.js', import.meta.url), 'utf8');
const styleStart = src.indexOf("style.id = 'ft-landscape-suggest-styles'");
const css = src.slice(styleStart, src.indexOf('document.head.appendChild(style)', styleStart));

const yieldRule = (() => {
  const i = css.indexOf('body:has(#in-app-notification-center-panel.is-open)');
  assert.ok(i >= 0, 'yield rule missing');
  return css.slice(i, css.indexOf('}', i) + 1);
})();

describe('LandscapeSuggestUI yields to open function panels', () => {
  it('steps aside while the Messages panel is open', () => {
    assert.match(yieldRule, /body:has\(#in-app-notification-center-panel\.is-open\) \.ft-landscape-suggest/);
  });

  it('steps aside while the narrow Sit options drawer is open', () => {
    assert.match(yieldRule, /body:has\(\.ft-narrow-idle-shell\.is-sheet-open\) \.ft-landscape-suggest/);
  });

  it('steps aside while an overlay-backed panel or an open aria-modal surface is showing', () => {
    assert.match(yieldRule, /body:has\(\.ft-overlay-backdrop\.is-visible:not\(\[hidden\]\)\) \.ft-landscape-suggest/);
    assert.match(
      yieldRule,
      /body:has\(\[aria-modal="true"\]:not\(\[hidden\]\):not\(\[aria-hidden="true"\]\)\) \.ft-landscape-suggest/
    );
  });

  it('yields with visibility only, so the closed narrow drawer (aria-hidden, no hidden attr) does not hide the hint on idle', () => {
    assert.match(yieldRule, /visibility:\s*hidden/);
    assert.match(yieldRule, /pointer-events:\s*none/);
    assert.doesNotMatch(yieldRule, /display:\s*none/);
    // A bare [role=dialog][aria-modal]:not([hidden]) also matches the closed
    // #ft-narrow-options-drawer and would hide the hint forever.
    assert.doesNotMatch(css, /\[role="dialog"\]\[aria-modal="true"\]:not\(\[hidden\]\)/);
  });

  it('keeps its registered z-index (DOCK 16) and the hidden-attribute display rule', () => {
    assert.match(css, /z-index:\s*\$\{Z\.DOCK\}/);
    assert.match(css, /\.ft-landscape-suggest\[hidden\] \{ display: none; \}/);
  });

  it('leaves Got it persistence and the #2138 welcome-bubble defer logic in place', () => {
    assert.match(src, /writeLandscapeSuggestDismissed\(this\._storage\);\s*this\.root\.hidden = true;/);
    assert.match(src, /const show = eligible && !this\._isWelcomeBubblePresent\(\)/);
    assert.match(src, /flower-blow-welcome-bubble/);
  });
});
