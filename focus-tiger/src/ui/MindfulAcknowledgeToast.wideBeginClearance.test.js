/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T22: on the 1440x900 wide desktop home, the late-night resting toast
// (WELLNESS_LATE_NIGHT_REST, bottom placement) overlapped Begin Practice.
// Wide desktop v2 now lifts the bottom toast above the Begin Practice top edge.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS,
  WIDE_COPY_BOTTOM_PX,
  WIDE_V2_BEGIN_PRACTICE_TOP_RATIO,
  WIDE_V2_TOAST_ABOVE_BEGIN_GAP_PX,
  ensureWideBeginClearanceStyles,
  homeClearanceBottomCss
} from './homeChromeClearance.js';
import { HOME_V2_CENTER_BUTTON_TOP_RATIO } from './homeLayoutV2DesignFreezeSkeleton.js';
import { MINDFUL_TOAST_PANEL_YIELD_CSS } from './MindfulAcknowledgeToast.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Resolve the clearance calc() for a viewport height (safe-area 0). */
function toastBottomPx(vh, top = 56, bottom = 88) {
  const stageH = vh - top - bottom;
  return vh - top - stageH * WIDE_V2_BEGIN_PRACTICE_TOP_RATIO + WIDE_V2_TOAST_ABOVE_BEGIN_GAP_PX;
}

/** Distance from viewport bottom to the Begin Practice top edge. */
function beginTopFromBottomPx(vh, top = 56, bottom = 88) {
  const stageH = vh - top - bottom;
  return vh - (top + stageH * WIDE_V2_BEGIN_PRACTICE_TOP_RATIO);
}

describe('wide desktop bottom toast clears Begin Practice (T22)', () => {
  it('uses the same button ratio as the v2 centre stage layout', () => {
    assert.equal(WIDE_V2_BEGIN_PRACTICE_TOP_RATIO, HOME_V2_CENTER_BUTTON_TOP_RATIO);
    const skeleton = fs.readFileSync(path.join(here, 'homeLayoutV2DesignFreezeSkeleton.js'), 'utf8');
    assert.match(
      skeleton,
      /#ft-home-begin-practice \{[\s\S]*?top: calc\(100% \* \$\{HOME_V2_CENTER_BUTTON_TOP_RATIO\}\)/
    );
  });

  it('the old shared wide bottom (135px) sat inside Begin Practice at 1440x900', () => {
    const buttonTop = beginTopFromBottomPx(900);
    const buttonBottom = buttonTop - 756 * 0.093;
    assert.ok(WIDE_COPY_BOTTOM_PX > buttonBottom, 'toast bottom edge above button bottom');
    assert.ok(WIDE_COPY_BOTTOM_PX < buttonTop, 'toast bottom edge below button top → overlap');
  });

  it('lifted toast bottom sits a clear gap above the Begin Practice top edge', () => {
    for (const vh of [720, 800, 900, 1080, 1440]) {
      const gap = toastBottomPx(vh) - beginTopFromBottomPx(vh);
      assert.ok(gap >= 8, `vh ${vh}: gap ${gap}`);
    }
    assert.equal(Math.round(toastBottomPx(900)), 196);
  });

  it('rule is scoped to wide desktop v2 bottom placement and beats the inline bottom', () => {
    assert.match(
      MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop:not\(\.ft-narrow-shell\) #mindful-acknowledge-toast\[data-placement="bottom"\]/
    );
    assert.match(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /bottom:[^;]*!important;/);
    assert.match(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /var\(--ft-v2-top, 56px\)/);
    assert.match(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /var\(--ft-v2-bottom, 88px\)/);
    assert.doesNotMatch(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /ft-home-v2-tablet|ft-home-v2-phone/);
    assert.doesNotMatch(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /data-placement="center"/);
    assert.doesNotMatch(MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS, /visibility|opacity/);
  });

  it('shared clearance and panel-yield behaviour are unchanged', () => {
    const wideWin = { matchMedia: () => ({ matches: false }) };
    assert.equal(homeClearanceBottomCss(wideWin), `${WIDE_COPY_BOTTOM_PX}px`);
    assert.match(MINDFUL_TOAST_PANEL_YIELD_CSS, /visibility:\s*hidden\s*!important/);
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#in-app-notification-center-panel\.is-open:not\(\[hidden\]\)\)/
    );
  });

  it('toast module injects the clearance stylesheet once', () => {
    const toastSrc = fs.readFileSync(path.join(here, 'MindfulAcknowledgeToast.js'), 'utf8');
    assert.match(toastSrc, /ensureWideBeginClearanceStyles\(/);
    const styles = [];
    const doc = {
      head: { appendChild: (el) => styles.push(el) },
      getElementById: (id) => styles.find((s) => s.id === id) || null,
      createElement: () => ({ id: '', textContent: '' })
    };
    assert.equal(ensureWideBeginClearanceStyles(doc), true);
    assert.equal(ensureWideBeginClearanceStyles(doc), true);
    assert.equal(styles.length, 1);
    assert.equal(styles[0].textContent, MINDFUL_TOAST_WIDE_BEGIN_CLEARANCE_CSS);
    assert.equal(ensureWideBeginClearanceStyles(null), false);
  });
});
