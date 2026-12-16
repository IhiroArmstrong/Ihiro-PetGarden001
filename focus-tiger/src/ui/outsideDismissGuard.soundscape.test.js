/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';

describe('outsideDismissGuard soundscape (11/27 row 3)', () => {
  it('treats the note as not blank space', () => {
    const note = {
      closest(sel) {
        if (
          sel === '#ambient-soundscape' ||
          sel === '.ambient-soundscape__mute' ||
          sel === '#ft-narrow-mute-btn' ||
          sel === '[data-testid="ft-home-v2-topbar-sound"]'
        ) {
          return note;
        }
        return null;
      }
    };
    assert.equal(shouldIgnoreOutsideDismissTarget(note), true);
  });
});
