/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('5173 #1: flower welcome bubble sits below the home v2 top bar', () => {
  const src = read('./FlowerBlowWelcomeBubbleUI.js');
  assert.match(src, /body\.ft-home-layout-v2 #\$\{ROOT_ID\}/);
  assert.match(src, /var\(--ft-v2-topbar-height, 48px\)/);
});

test('5173 #2: idle tap hint waits while the cold-start goal card is pending', () => {
  const main = read('../main.js');
  assert.match(main, /firstCardPending: productChrome && shouldOfferColdStartGoalCard\(storage\)/);
});

test('5173 #3: What Samatia is card uses the shared --font-family', () => {
  const src = read('./OnboardingHintsUI.js');
  const block = src.match(/\.onboarding-app-purpose \{[\s\S]*?\n      \}/);
  assert.ok(block, 'purpose card rule missing');
  assert.match(block[0], /font-family: var\(--font-family/);
  assert.doesNotMatch(block[0], /serif;/);
});

test('5173 #4: legacy Confide ear entries are hidden on home v2', () => {
  const src = read('./homeLayoutV2.js');
  assert.match(src, /body\.ft-home-layout-v2 #confide-ear-chrome \{\s*display: none !important;/);
  assert.match(src, /body\.ft-home-layout-v2 #ft-narrow-confide-btn \{\s*display: none !important;/);
});

test('5173 #6 / T134-K5: right-rail Sit with Yin opens the five-step SimpleSitUI, not Quiet Together', () => {
  const src = read('./homeLayoutV2RightWire.js');
  const fn = src.slice(src.indexOf('export function activateHomeLayoutV2RightEntry'));
  const branch = fn.indexOf("if (proxy === 'quiet-together')");
  assert.ok(branch > 0, 'sit-yin branch missing');
  assert.match(fn.slice(branch), /openSimpleSitFromRightRail\(\)/);
  assert.doesNotMatch(fn, /getElementById\('btn-focus'\)/);
  assert.doesNotMatch(fn.slice(branch), /proxyMenuItem\('quiet-together'\)/);
  assert.ok(branch < fn.indexOf('wide.proxyMenuItem(proxy)'), 'branch must run before menu proxy');
});

test('main menu visible root title is Samatia; aria-labels keep WIDE_MORE_ARIA', () => {
  const src = read('./WideIdleMoreMenu.js');
  assert.match(src, /const WIDE_MORE_ROOT_TITLE = 'Samatia';/);
  assert.match(src, /: WIDE_MORE_ROOT_TITLE;/);
  assert.match(src, /this\.menu\?\.setAttribute\('aria-label', t\('WIDE_MORE_ARIA'\)\)/);
  assert.match(src, /this\.moreBtn\.setAttribute\('aria-label', t\('WIDE_MORE_ARIA'\)\)/);
  assert.match(src, /this\.sheetTitle\.setAttribute\('aria-label', t\('WIDE_MORE_ARIA'\)\)/);
});
