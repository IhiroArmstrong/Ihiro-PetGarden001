/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { Z } from './zIndexLayers.js';
import {
  HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID,
  homeLayoutV2ResponsiveZIndexCss,
  injectHomeLayoutV2ResponsiveZIndexFix
} from './homeLayoutV2ResponsiveZIndexFix.js';

describe('homeLayoutV2ResponsiveZIndexFix', () => {
  it('exports a stable style id and CSS covering phone/R-41/#14/#15/modals', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    assert.equal(HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID, 'ft-home-v2-responsive-zindex-r41-styles');
    assert.match(css, /ft-home-v2-phone #sprite-stage/);
    assert.match(css, /ft-home-v2-phone #ft-home-v2-right/);
    assert.match(css, /quiet-together-lanterns/);
    assert.match(css, /white-space:\s*nowrap/);
    assert.match(css, /session-start-dock/);
    assert.match(css, /WITHOUT transform|ft-v2-center-edge/);
    assert.match(css, /transform: none !important/);
    assert.match(css, /ft-home-v2-center-stage__face/);
    assert.match(css, /onboarding-privacy-sheet/);
    assert.match(css, /tiger-reflection-moment/);
    assert.match(css, /confide-to-yin__chat-consent\[hidden\]/);
    assert.match(css, /flex: 0 0 auto !important/);
    assert.match(css, /0\.794/);
    assert.match(css, /padding-right: 96px/);
  });

  it('is wired from applyHomeLayoutV2Chrome without touching main.js', () => {
    const homeSrc = readFileSync(new URL('./homeLayoutV2.js', import.meta.url), 'utf8');
    assert.match(homeSrc, /injectHomeLayoutV2ResponsiveZIndexFix/);
    const mainSrc = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
    assert.doesNotMatch(mainSrc, /homeLayoutV2ResponsiveZIndexFix/);
  });

  it('injects or refreshes the style tag in document head', () => {
    const previous = globalThis.document;
    /** @type {any[]} */
    const kids = [];
    const styleEl = { id: '', textContent: '' };
    globalThis.document = {
      getElementById: (id) => (id === HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID ? null : null),
      createElement: () => styleEl,
      head: {
        appendChild(el) {
          kids.push(el);
        }
      }
    };
    try {
      injectHomeLayoutV2ResponsiveZIndexFix();
      assert.equal(styleEl.id, HOME_V2_RESPONSIVE_ZINDEX_STYLE_ID);
      assert.match(styleEl.textContent, /ft-home-v2-phone #sprite-stage/);
      assert.equal(kids.length, 1);
    } finally {
      globalThis.document = previous;
    }
  });
  it('375 phone lifts the open Sign in panel above the narrow shell home CTAs', () => {
    const css = homeLayoutV2ResponsiveZIndexCss();
    const rule =
      /body\.ft-home-layout-v2\.ft-home-v2-phone\s+#email-journey-restore-panel:not\(\[hidden\]\)\s*\{\s*z-index:\s*(\d+)\s*!important/;
    const m = css.match(rule);
    assert.ok(m, 'phone rule for open #email-journey-restore-panel missing');
    // Narrow home CTAs sit in .ft-narrow-idle-shell (z NARROW_SHELL 30);
    // phone top bar is NARROW_STAGE 32 and must stay reachable.
    assert.ok(Number(m[1]) > Z.NARROW_SHELL, 'panel must be above narrow shell');
    assert.ok(Number(m[1]) < Z.NARROW_STAGE, 'panel must stay below phone top bar');
    // Closed panel must not be lifted, and wide layout must be untouched.
    assert.doesNotMatch(css, /ft-home-v2-desktop[^{]*#email-journey-restore-panel/);
  });
});
