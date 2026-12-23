/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression for fix/modals-moments-ui-lifecycle-runtime-boundaries:
// 1) default localStorage access must survive SecurityError (blocked site data);
// 2) FocusCircleWitnessLeaveUI fade-out removal must not tear down a picker
//    that replaced it during the 280ms fade.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(here, f), 'utf8');

const FILES = [
  'SupportYinModalUI.js',
  'TigerReflectionMoment.js',
  'MembershipUnlockUI.js',
  'TipJarUI.js',
  'FiveMomentsCompassUI.js',
  'FocusCircleWitnessLeaveUI.js',
  'ContemplativeInquiryUI.js'
];

for (const f of FILES) {
  test(`${f}: default localStorage read is wrapped against SecurityError`, () => {
    const src = read(f);
    assert.match(src, /function safeDefaultLocalStorage\(\) \{\s*try \{/);
    const body = src.replace(/function safeDefaultLocalStorage\(\) \{[\s\S]*?\n\}\n/, '');
    assert.doesNotMatch(
      body,
      /typeof localStorage !== 'undefined' \? localStorage/,
      'unguarded default localStorage read remains'
    );
    assert.doesNotMatch(
      body,
      /globalThis\.localStorage : null/,
      'unguarded default globalThis.localStorage read remains'
    );
  });
}

test('TigerReflectionMoment passes a stub storage to the health shortcut when site data is blocked', () => {
  const src = read('TigerReflectionMoment.js');
  assert.match(src, /mountReflectionHealthShortcut\(this\.root, \{[\s\S]*?BLOCKED_STORAGE_STUB/);
  assert.match(src, /syncReflectionHealthShortcut\(host, button, hint, \{[\s\S]*?BLOCKED_STORAGE_STUB/);
});

test('ContemplativeInquiryUI never stores null storage (callees would re-read localStorage)', () => {
  const src = read('ContemplativeInquiryUI.js');
  assert.match(src, /safeDefaultLocalStorage\(\) \?\?\s*BLOCKED_STORAGE_STUB/);
});

test('FocusCircleWitnessLeaveUI pending picker fade-out is invalidated when picker DOM changes', () => {
  const src = read('FocusCircleWitnessLeaveUI.js');
  assert.match(src, /_removePickerDom\(\) \{\s*(?:this\._releaseEscapeLayer\('picker'\);\s*)?this\._pickerGen \+= 1;/);
  assert.match(
    src,
    /const gen = this\._pickerGen;[\s\S]*?const finish = \(\) => \{\s*if \(gen !== this\._pickerGen \|\| this\._pickerRoot !== root\) return;/
  );
});
