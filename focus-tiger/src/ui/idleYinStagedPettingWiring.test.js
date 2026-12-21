/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T122 (F-146) plan A · wiring contract for IdleYinTapAnchorUI staged petting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'IdleYinTapAnchorUI.js'), 'utf8');
const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');

test('staged petting controller is wired and gated by the armed (canPlayIdleYinTap) state', () => {
  assert.match(src, /createIdleYinStagedPettingController\(\{/);
  // New presses stay gated by the armed state...
  assert.match(src, /if \(!this\.isArmed\(\) \|\| foreignControl\(event\.target\)\) return;/);
  // ...while an in-progress gesture may continue after the anchor is disarmed
  // (Stage 1 playback disarms it); setArmed(false) must not cancel it.
  assert.match(src, /canInteract: \(\) => this\.isArmed\(\) \|\| Boolean\(this\._stagedController\?\.isActive\(\)\)/);
  assert.doesNotMatch(src, /if \(!this\._armed && this\._stagedController\?\.isActive\(\)\) this\._stagedOnCancel\?\.\(\)/);
  assert.match(src, /if \(!this\._armed && this\._stagedController\?\.isActive\(\)\) \{/);
  assert.match(src, /_applyDeferredStagedDisarm\(\) \{\s*if \(!this\._armed && !this\._stagedController\?\.isActive\(\)\) this\._syncVisibility\(\);/);
});

test('plain click / keyboard tap path is kept; staged gestures suppress only their own click', () => {
  assert.match(src, /if \(!this\._armed\) return;\s*this\.handlers\.onTap\?\.\(\);/);
  assert.match(src, /this\.hit\.addEventListener\(\s*'click',\s*\(event\) => \{\s*if \(!this\._stagedSuppressClick\) return;/);
  assert.match(src, /setTimeout\(\(\) => \{\s*this\._stagedSuppressClick = false;\s*\}, 0\);/);
});

test('reactions surface via optional callback + bubbling CustomEvent; main.js wires formal playback', () => {
  assert.match(src, /this\.handlers\.onStagedPetting\?\.\(detail\)/);
  assert.match(src, /new CustomEvent\(YIN_STAGED_PETTING_EVENT, \{ detail, bubbles: true \}\)/);
  assert.match(mainSrc, /createIdleYinTapHandlers\(\{[\s\S]*?emotionController, spritePlayer,/);
  const playbackSrc = readFileSync(join(here, '../core/idleYinStagedPettingPlayback.js'), 'utf8');
  assert.doesNotMatch(playbackSrc, /window\.__emotionController\.|window\.__spritePlayer\b(?![^\n]*never)/);
});

test('pointer listeners are removed on dispose', () => {
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    assert.match(src, new RegExp("document\\.removeEventListener\\('" + type + "'"));
  }
});
