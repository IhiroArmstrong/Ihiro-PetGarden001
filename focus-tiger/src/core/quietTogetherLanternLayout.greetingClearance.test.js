/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS,
  IDLE_GREETING_TOP_RATIO,
  IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS,
  IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS,
  IDLE_PRESENCE_ABOVE_GREETING_GAP_PX
} from './quietTogetherLanternLayout.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

describe('wide idle presence captions clear the idle greeting (5173 #41)', () => {
  it('uses the same greeting-top ratio as the Home v2 idle greeting', () => {
    const skeleton = read('../ui/homeLayoutV2DesignFreezeSkeleton.js');
    const m = skeleton.match(
      /HOME_V2_CENTER_GREETING_TOP_RATIO\s*=\s*([0-9.]+)/
    );
    assert.ok(m, 'greeting ratio constant present');
    assert.equal(Number(m[1]), IDLE_GREETING_TOP_RATIO);
  });

  it('anchors the caption bottom to the greeting top plus a gap', () => {
    assert.match(
      IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS,
      /100vh - \(var\(--ft-v2-top, 56px\) \+ \(100vh - var\(--ft-v2-top, 56px\) - var\(--ft-v2-bottom, 88px\)\) \* 0\.822\)/
    );
    assert.ok(IDLE_PRESENCE_ABOVE_GREETING_GAP_PX >= 6);
    assert.equal(IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS, 'calc(var(--ft-v2-bottom, 88px) + 108px)');
    assert.equal(IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS, 'calc(var(--ft-v2-bottom, 88px) + 160px)');
  });

  it('lantern chrome lifts on wide desktop/tablet only, never below the old offset', () => {
    const src = read('../ui/QuietTogetherLanternsChrome.js');
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop #quiet-together-lanterns\.quiet-together-lanterns,[\s\S]*?bottom: max\(\s*\$\{IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS\},\s*\$\{IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS\}\s*\) !important;/
    );
    assert.doesNotMatch(src, /ft-home-v2-phone #quiet-together-lanterns/);
  });

  it('circle chrome keeps its 52px stack above the lanterns', () => {
    const src = read('../ui/FocusCirclePresenceChrome.js');
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop #focus-circle-presence\.focus-circle-presence,[\s\S]*?bottom: max\(\s*\$\{IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS\},\s*calc\(\$\{IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS\} \+ 52px\)\s*\);/
    );
    assert.doesNotMatch(src, /ft-home-v2-phone #focus-circle-presence/);
  });

  it('geometry: caption bottom stays >= 8px above greeting top at wide heights', () => {
    const top = 56;
    for (const vh of [720, 800, 900, 1080, 1440]) {
      const bottom = 88;
      const greetingTop = top + (vh - top - bottom) * IDLE_GREETING_TOP_RATIO;
      const need = vh - greetingTop + IDLE_PRESENCE_ABOVE_GREETING_GAP_PX;
      const offset = Math.max(bottom + 108, need);
      const captionBottomY = vh - offset;
      assert.ok(
        greetingTop - captionBottomY >= IDLE_PRESENCE_ABOVE_GREETING_GAP_PX - 0.01,
        `vh=${vh}`
      );
    }
  });
});
