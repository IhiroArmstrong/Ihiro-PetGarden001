/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

describe('AmbientSoundscapeUI L5 volume tips', () => {
  it('volume sliders and note use glass-ear instead of native title', () => {
    const src = readFileSync(join(here, 'AmbientSoundscapeUI.js'), 'utf8');
    assert.match(src, /attachGlassHoverTip\(this\.volumeLabel/);
    assert.match(src, /attachGlassHoverTip\(this\.chimeVolumeLabel/);
    assert.match(src, /consumeTouchFirstToast\('ambient-soundscape-mute'\)/);
    assert.doesNotMatch(src, /volumeLabel\?\.setAttribute\('title'/);
    assert.doesNotMatch(src, /chimeVolumeLabel\?\.setAttribute\('title'/);
  });

  it('keeps a user-opened note panel when focusing ends (11/27 row 17)', () => {
    const src = readFileSync(join(here, 'AmbientSoundscapeUI.js'), 'utf8');
    assert.match(src, /canOfferPracticeVoice/);
    assert.match(
      src,
      /if \(!this\._sessionActive && !this\._narrowForcedPanel\)/
    );
  });

  it('E-12 sound panel is fixed-position with title drag chrome', () => {
    const src = readFileSync(join(here, 'AmbientSoundscapeUI.js'), 'utf8');
    assert.match(src, /data-ft-glass-drag-chrome/);
    assert.match(src, /\.ambient-soundscape__panel[\s\S]*?position:\s*fixed/);
    assert.match(src, /_resetSoundPanelDragStyles/);
  });
});

