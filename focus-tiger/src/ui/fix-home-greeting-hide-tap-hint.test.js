/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home greeting banner vs idle "Try touching or tapping Yin's head" hint.
 *
 * Root cause: the hint defers to the flower-blow welcome bubble, but nothing
 * checked the home greeting banner (#in-app-reminder-banner). After the welcome
 * bubble went away the hint appeared, then the translucent greeting banner
 * stacked on top of it, leaving the hint's lower edge visible and its text
 * bleeding through. Fix: hide only the hint bubble with a `:has()` rule while
 * the banner is on screen (until `[hidden]` is restored after the fade-out).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const anchorSrc = readFileSync(join(here, 'IdleYinTapAnchorUI.js'), 'utf8');
const bannerSrc = readFileSync(join(here, 'InAppReminderBannerUI.js'), 'utf8');
const gateSrc = readFileSync(join(here, '../core/idleYinTapHintGate.js'), 'utf8');

const RULE =
  /body:has\(#in-app-reminder-banner:not\(\[hidden\]\)\)\s*\.idle-yin-tap-anchor__hint\s*\{\s*display:\s*none\s*!important;\s*\}/;

test('home greeting banner on screen hides the idle Yin hint bubble', () => {
  assert.match(anchorSrc, RULE);
});

test('rule keys off the real banner id and its hidden lifecycle', () => {
  assert.match(bannerSrc, /this\.element\.id = 'in-app-reminder-banner'/);
  // show(): hidden removed before the fade-in.
  assert.match(bannerSrc, /this\.element\.hidden = false;/);
  // hide(): is-visible removed first, [hidden] restored only after the fade
  // (or immediately) → the hint stays hidden through the fade-out.
  assert.match(
    bannerSrc,
    /this\.element\.classList\.remove\('is-visible'\);[\s\S]*?this\.element\.hidden = true;[\s\S]*?setTimeout\(\(\) => \{\s*if \(!this\._visible\) this\.element\.hidden = true;/
  );
});

test('fix only hides the hint bubble and leaves seen/visibility logic alone', () => {
  const m = anchorSrc.match(RULE);
  assert.ok(m);
  assert.doesNotMatch(m[0], /idle-yin-tap-anchor__hit/);
  assert.doesNotMatch(m[0], /#idle-yin-tap-anchor\b/);
  assert.match(anchorSrc, /this\.hint\.hidden = !on/);
  // Seen flag is only written by the tap handler path; the gate has no timer.
  assert.doesNotMatch(gateSrc, /setTimeout/);
});
