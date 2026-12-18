/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'homeLayoutV2.js'), 'utf8');

describe('home v2 phone Confide / Thought Drop entry (375)', () => {
  it('keeps the legacy left ear and narrow ActionBar ear hidden in home v2', () => {
    assert.match(src, /body\.ft-home-layout-v2 #confide-ear-chrome \{\s*display: none !important;/);
    assert.match(src, /body\.ft-home-layout-v2 #ft-narrow-confide-btn \{\s*display: none !important;/);
  });

  it('shows the phone-only entry only on the phone band while narrow idle', () => {
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-phone\.ft-narrow-idle\s+#ft-home-v2-phone-confide-entry:not\(\[hidden\]\) \{/
    );
    assert.match(src, /#ft-home-v2-phone-confide-entry \{\s*display: none;\s*\}/);
    assert.doesNotMatch(
      src,
      /ft-home-v2-(desktop|tablet)[^{]*#ft-home-v2-phone-confide-entry[^{]*\{[^}]*display:\s*(inline-)?flex/
    );
  });

  it('hides the phone entry while the Thought Drop card is visible', () => {
    assert.match(
      src,
      /body:has\(#confide-to-yin-card\.is-visible\) #ft-home-v2-phone-confide-entry \{\s*display: none !important;/
    );
  });

  it('uses a z-index token, not a raw literal', () => {
    const block = src.slice(src.indexOf('#ft-home-v2-phone-confide-entry:not([hidden])'));
    const decl = block.match(/z-index:\s*([^;]+);/);
    assert.ok(decl, 'z-index declared');
    assert.match(decl[1], /\$\{Z\.[A-Z_]+\}/);
  });

  it('opens Thought Drop through the right-rail path and mounts from applyHomeLayoutV2Chrome', () => {
    assert.match(src, /confideUi\.open\(\{ fromHomeV2RightRail: true \}\)/);
    assert.match(src, /syncHomeV2PhoneConfideEntry\(enabled\)/);
    assert.match(src, /export const HOME_V2_PHONE_CONFIDE_ENTRY_ID = 'ft-home-v2-phone-confide-entry'/);
  });
});
