/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * TD-03 Cluster B regression: top bar covering whisper / awaken invite,
 * mid-narrow brand truncation, landscape hint over Calm card, Esc handling.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, beforeEach } from 'node:test';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');

const whisper = read('TransitionMomentUI.js');
const awaken = read('AwakenInviteUI.js');
const landscape = read('LandscapeSuggestUI.js');
const topbar = read('homeLayoutV2TopBar.js');
const email = read('EmailJourneyRestorePanelUI.js');
const language = read('LanguagePreferenceUI.js');
const quietLine = read('DailyZenQuoteCardUI.js');

describe('TD-03 Cluster B · whisper / awaken invite clear the v2 top bar', () => {
  it('whisper mounts on body under Home v2 with fixed top below the bar', () => {
    assert.match(whisper, /root\.dataset\.ftV2BodyMounted = '1'/);
    assert.match(whisper, /mount\.appendChild\(root\)/);
    assert.match(
      whisper,
      /\.transition-moment-whisper\[data-ft-v2-body-mounted='1'\] \{\s*position: fixed;/
    );
    assert.match(whisper, /z-index: \$\{Z\.NARROW_REMINDER\};/);
  });

  it('awaken invite skips the inline ~12px clearance under Home v2 and mounts on body', () => {
    assert.match(awaken, /if \(!homeV2\) \{\s*root\.style\.top = homeClearanceTopCss\(\);/);
    assert.match(awaken, /root\.dataset\.ftV2BodyMounted = '1'/);
    assert.match(
      awaken,
      /\.awaken-invite\[data-ft-v2-body-mounted='1'\] \{\s*position: fixed;/
    );
  });
});

describe('TD-03 Cluster B · brand truncation and landscape hint', () => {
  it('drops the hidden ⋯ slot on the phone band so ‹ does not cover Samatia', () => {
    assert.match(
      topbar,
      /body\.ft-home-layout-v2\.ft-home-v2-phone #ft-home-v2-topbar-menu-slot \{\s*display: none;\s*\}/
    );
  });

  it('uses a two-row expanded top bar between 561px and 900px (768 tablet)', () => {
    const start = topbar.indexOf('@media (min-width: 561px) and (max-width: 900px)');
    assert.ok(start > 0);
    const block = topbar.slice(start, topbar.indexOf('`;', start));
    assert.match(
      block,
      /ft-home-v2-topbar-expanded #\$\{HOME_V2_TOPBAR_ID\} \.ft-home-v2-topbar__group--expand \{\s*position: absolute;/
    );
    assert.match(block, /top: var\(--ft-v2-topbar-height\);/);
  });

  it('moves the landscape hint below the Calm / TODAY cards on the v2 phone band', () => {
    assert.match(
      landscape,
      /body\.ft-home-layout-v2\.ft-home-v2-phone \.ft-landscape-suggest \{\s*top: calc\(\s*env\(safe-area-inset-top, 0px\) \+ var\(--ft-v2-topbar-height, 48px\) \+ 272px\s*\);\s*\}/
    );
  });
});

describe('TD-03 Cluster B · Esc', () => {
  it('top bar ignores dialogs hidden through an ancestor or display:none', () => {
    assert.match(topbar, /function isDialogShown\(dialog\)/);
    assert.match(topbar, /dialog\.closest\('\[hidden\]'\)/);
    assert.match(topbar, /if \(!isDialogShown\(dialog\)\) continue;/);
  });

  it('Sign in, Language and Quiet Line register on the shared Escape stack', () => {
    for (const src of [email, language, quietLine]) {
      assert.match(src, /pushOverlayEscapeLayer\(\{/);
      assert.match(src, /ensureOverlayEscapeListener\(\)/);
      assert.match(src, /_releaseEscapeLayer\(\)/);
    }
  });

  describe('escape stack behaviour', () => {
    beforeEach(() => resetOverlayEscapeStackForTests());

    it('closes only the topmost layer and pops cleanly', () => {
      const closed = [];
      let popA;
      let popB;
      popA = pushOverlayEscapeLayer({
        id: 'language-preference-panel',
        dismiss: () => {
          closed.push('lang');
          popA();
        }
      });
      popB = pushOverlayEscapeLayer({
        id: 'daily-zen-quote-card',
        dismiss: () => {
          closed.push('quiet');
          popB();
        }
      });
      const ev = () => ({
        key: 'Escape',
        preventDefault() {},
        stopImmediatePropagation() {}
      });
      assert.equal(dispatchOverlayEscape(ev()), true);
      assert.deepEqual(closed, ['quiet']);
      assert.deepEqual(peekOverlayEscapeStackIds(), ['language-preference-panel']);
      assert.equal(dispatchOverlayEscape(ev()), true);
      assert.deepEqual(closed, ['quiet', 'lang']);
      assert.deepEqual(peekOverlayEscapeStackIds(), []);
      assert.equal(dispatchOverlayEscape(ev()), false);
    });
  });
});
