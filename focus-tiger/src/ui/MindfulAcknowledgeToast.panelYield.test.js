/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Bottom wellness / resting toast (WELLNESS_LATE_NIGHT_REST etc.) must yield
 * while Honesty ("Share Your Quiet Moments") and peer card panels are open,
 * then return when those surfaces close. Center acknowledgements stay ungated.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MINDFUL_TOAST_PANEL_YIELD_CSS } from './MindfulAcknowledgeToast.js';

const here = dirname(fileURLToPath(import.meta.url));
const toastSrc = readFileSync(join(here, 'MindfulAcknowledgeToast.js'), 'utf8');
const honestySrc = readFileSync(join(here, 'HonestyCheckInUI.js'), 'utf8');
const microSrc = readFileSync(join(here, 'MicroRitualUI.js'), 'utf8');

describe('MindfulAcknowledgeToast yields bottom resting bubble to open panels', () => {
  it('home: bottom toast still paints at GLASS_CARD when no panel is open', () => {
    assert.match(toastSrc, /z-index:\$\{Z\.GLASS_CARD\}/);
    assert.match(toastSrc, /dataset\.placement = 'bottom'/);
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#honesty-check-in\) #mindful-acknowledge-toast\[data-placement="bottom"\]/
    );
  });

  it('Honesty / peer panels open: hide only bottom placement (not center ack)', () => {
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#honesty-check-in\) #mindful-acknowledge-toast\[data-placement="bottom"\]/
    );
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#micro-ritual\) #mindful-acknowledge-toast\[data-placement="bottom"\]/
    );
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#arrival-practice\) #mindful-acknowledge-toast\[data-placement="bottom"\]/
    );
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(#in-app-notification-center-panel\.is-open:not\(\[hidden\]\)\)/
    );
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(\[data-ft-glass-card="1"\]\.is-visible:not\(\[hidden\]\)\)/
    );
    assert.match(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /body:has\(\[aria-modal="true"\]:not\(\[hidden\]\):not\(\[aria-hidden="true"\]\)\)/
    );
    assert.match(MINDFUL_TOAST_PANEL_YIELD_CSS, /visibility:\s*hidden\s*!important/);
    assert.match(MINDFUL_TOAST_PANEL_YIELD_CSS, /opacity:\s*0\s*!important/);
    assert.doesNotMatch(MINDFUL_TOAST_PANEL_YIELD_CSS, /data-placement="center"/);
    assert.doesNotMatch(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /#mindful-acknowledge-toast\s*\{/
    );
  });

  it('Honesty / micro-ritual close: DOM teardown drops :has() match so toast returns', () => {
    assert.match(honestySrc, /this\.root\.id = 'honesty-check-in'/);
    assert.ok(honestySrc.includes("this.root?.remove()"));
    assert.match(microSrc, /this\.root\.id = 'micro-ritual'/);
    assert.ok(microSrc.includes("this.root?.remove()"));
    assert.doesNotMatch(
      MINDFUL_TOAST_PANEL_YIELD_CSS,
      /#honesty-check-in\.is-open/
    );
  });

  it('injects the yield stylesheet from the toast module (idempotent id)', () => {
    assert.match(toastSrc, /ft-mindful-toast-panel-yield/);
    assert.match(toastSrc, /ensurePanelYieldStyles/);
    assert.match(toastSrc, /getElementById\(YIELD_STYLE_ID\)/);
    assert.match(toastSrc, /MINDFUL_TOAST_PANEL_YIELD_CSS/);
    assert.match(
      toastSrc,
      /constructor[\s\S]*?ensurePanelYieldStyles[\s\S]*?createElement\('div'\)/
    );
  });

  it('keeps center acknowledgements at TOAST z-index', () => {
    assert.match(toastSrc, /z-index:\$\{Z\.TOAST\}/);
  });
});
