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
const src = readFileSync(join(here, 'PresenceFieldPreferenceUI.js'), 'utf8');

describe('PresenceFieldPreferenceUI glass blur, row layout & viewport clearance', () => {
  it('interpolates GLASS_BLUR_CSS as standalone declarations (not invalid backdrop-filter: backdrop-filter:...)', () => {
    assert.doesNotMatch(src, /backdrop-filter:\s*\$\{GLASS_BLUR_CSS\}/);
    assert.match(src, /\n\s*\$\{GLASS_BLUR_CSS\};/);
  });

  it('uses GLASS_FILL_STRONG for the floating panel surface over Home Layout v2 rails', () => {
    assert.match(
      src,
      /\.presence-field-pref__panel\s*\{[\s\S]*?background:\s*\$\{GLASS_FILL_STRONG\};/
    );
  });

  it('uses Z.GLASS_CARD token without bare numeric z-index literals', () => {
    assert.match(src, /z-index:\s*\$\{Z\.GLASS_CARD\};/);
    assert.doesNotMatch(src, /z-index:\s*\d+/);
  });

  it('aligns checkbox beside copy in a horizontal flex row and wraps label + hint in __copy', () => {
    assert.match(
      src,
      /\.presence-field-pref__toggle\s*\{[\s\S]*?flex-direction:\s*row;[\s\S]*?align-items:\s*flex-start;/
    );
    assert.match(src, /presence-field-pref__copy/);
    assert.match(src, /this\.copyEl\.append\(this\.toggleText,\s*this\.hintEl\)/);
  });

  it('guards 48px topbar clearance via max-height/overflow-y and centers on narrow viewports', () => {
    assert.match(src, /max-height:\s*calc\(100dvh\s*-\s*112px/);
    assert.match(src, /overflow-y:\s*auto;/);
    assert.match(src, /@media\s*\(max-width:\s*600px\)/);
  });
});
