/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'HelpCenterUI.js'), 'utf8');

function ruleBodies(selector) {
  const needle = '\n      ' + selector + ' {';
  const bodies = [];
  let at = src.indexOf(needle);
  while (at >= 0) {
    const end = src.indexOf('}', at);
    bodies.push(src.slice(at, end + 1));
    at = src.indexOf(needle, end);
  }
  assert.ok(bodies.length > 0, 'Expected rule for ' + selector);
  return bodies;
}

function anyRuleMatches(selector, re) {
  return ruleBodies(selector).some((body) => re.test(body));
}

test('Help Center header is a three-column grid: back | title | Close', () => {
  assert.match(src, /this\.header\.append\(this\.backBtn, this\.titleEl, this\.closeBtn\)/);
  const header = ruleBodies('.help-center__header')[0];
  assert.match(header, /display:\s*grid/);
  assert.match(header, /grid-template-columns:\s*auto 1fr auto/);
});

test('Help Center Close stays pinned to the right column even when Back is hidden', () => {
  // On the index view the back button carries the [hidden] attribute and is
  // removed from grid auto-placement, which used to push Close into column 2.
  assert.match(src, /this\.backBtn\.hidden = true/);
  assert.ok(anyRuleMatches('.help-center__back', /grid-column:\s*1;/));
  assert.ok(anyRuleMatches('.help-center__title', /grid-column:\s*2;/));
  assert.ok(anyRuleMatches('.help-center__close', /grid-column:\s*3;/));
  assert.ok(anyRuleMatches('.help-center__close', /justify-self:\s*end;/));
});

test('Help Center situation chips wrap instead of clipping at the panel right edge', () => {
  const row = ruleBodies('.help-center__situation-row').join('\n');
  assert.match(row, /display:\s*flex/);
  assert.match(row, /flex-wrap:\s*wrap;/);
  assert.doesNotMatch(row, /flex-wrap:\s*nowrap/);
  assert.doesNotMatch(row, /overflow-x:\s*auto/);
  const chip = ruleBodies('.help-center__situation-chip').join('\n');
  assert.match(chip, /max-width:\s*100%;/);
  assert.doesNotMatch(chip, /white-space:\s*nowrap/);
});

test('Help Center header / chip layout fix adds no bare z-index literals', () => {
  for (const selector of [
    '.help-center__back',
    '.help-center__title',
    '.help-center__close',
    '.help-center__situation-row',
    '.help-center__situation-chip'
  ]) {
    assert.doesNotMatch(ruleBodies(selector).join('\n'), /z-index\s*:/);
  }
});
