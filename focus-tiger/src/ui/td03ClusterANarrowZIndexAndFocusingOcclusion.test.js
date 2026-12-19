/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * TD-03 Cluster A (SC-03/04/05/06/07/10):
 * 1) Phone-band idle home controls (.ft-narrow-idle-shell z30 hosting Begin
 *    Practice + 3 balls, v2 left column z12) must not paint over / intercept
 *    Guided Meditation, Ground Exercise, My Practices playback, or Sign in.
 * 2) Focusing Pause / Add 5 min (#focus-sit-adjust) and Rise must not be covered
 *    by the v2 left column (.ft-home-v2-today-min, CLUSTER 12).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';
import { Z, REGISTERED_Z_VALUES } from './zIndexLayers.js';

const css = homeLayoutV2ResponsiveZIndexCss();

/** Split the stylesheet into { selectors:[...], body } rules (flat, no nesting needed here). */
function parseRules(text) {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const selectors = m[1]
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    rules.push({ selectors, body: m[2] });
  }
  return rules;
}

const rules = parseRules(css);

function zOf(body) {
  const z = body.match(/z-index:\s*(\d+)\s*!important/);
  return z ? Number(z[1]) : NaN;
}

const OVERLAY_PANELS = [
  '#guided-meditation',
  '#ground-exercise-choice',
  '#custom-ritual-playback'
];

const IDLE_CTAS = [
  '#ft-narrow-home-ctas',
  '#ft-narrow-home-begin-practice',
  '#ft-narrow-home-idle-greeting'
];

test('phone band lifts #ui-overlay above the narrow idle shell while guided / ground / custom playback is open', () => {
  for (const panel of OVERLAY_PANELS) {
    const sel = `body.ft-home-layout-v2.ft-home-v2-phone:has(${panel}:not([hidden])) #ui-overlay`;
    const hit = rules.find((r) => r.selectors.includes(sel));
    assert.ok(hit, `missing phone overlay lift for ${panel}`);
    const z = zOf(hit.body);
    assert.equal(z, Z.JOURNEY_LOG_DIM, `lift for ${panel} must be JOURNEY_LOG_DIM !important`);
    assert.ok(z > Z.NARROW_SHELL, 'above narrow idle shell (30)');
    assert.ok(z > Z.CLUSTER, 'above v2 left column (12)');
    assert.ok(z < Z.NARROW_STAGE, 'below phone top bar (32)');
  }
  assert.ok(REGISTERED_Z_VALUES.has(Z.JOURNEY_LOG_DIM));
});

test('narrow idle CTAs are parked (hidden + click-through) while those panels or Sign in are open', () => {
  for (const panel of [...OVERLAY_PANELS, '#email-journey-restore-panel']) {
    for (const cta of IDLE_CTAS) {
      const sel = `body.ft-home-layout-v2:has(${panel}:not([hidden])) ${cta}`;
      const hit = rules.find((r) => r.selectors.includes(sel));
      assert.ok(hit, `missing park rule for ${cta} while ${panel} open`);
      assert.match(hit.body, /visibility:\s*hidden\s*!important/);
      assert.match(hit.body, /pointer-events:\s*none\s*!important/);
    }
  }
});

test('narrow idle CTAs are never hidden unconditionally', () => {
  for (const cta of IDLE_CTAS) {
    for (const r of rules) {
      if (r.selectors.includes(cta) && /visibility:\s*hidden/.test(r.body)) {
        assert.fail(`${cta} hidden without an open-overlay condition`);
      }
    }
  }
});

test('Focusing lifts #ui-overlay above the v2 left column (.ft-home-v2-today-min) while #focus-sit-adjust is shown', () => {
  const wideSel =
    'body.ft-home-layout-v2:has(#focus-sit-adjust:not([hidden])) #ui-overlay';
  const wide = rules.find((r) => r.selectors.includes(wideSel));
  assert.ok(wide, 'missing wide Focusing overlay lift');
  const zw = zOf(wide.body);
  assert.equal(zw, Z.PANEL);
  assert.ok(zw > Z.CLUSTER, 'above left column CLUSTER 12');
  assert.ok(zw > Z.CLUSTER + 2, 'above v2 top bar tier CLUSTER+2 (14)');
  assert.ok(zw < Z.OVERLAY_DIM, 'stays below modal dim tier 17');

  for (const band of ['ft-home-v2-phone', 'ft-narrow-shell']) {
    const sel = `body.ft-home-layout-v2.${band}:has(#focus-sit-adjust:not([hidden])) #ui-overlay`;
    const hit = rules.find((r) => r.selectors.includes(sel));
    assert.ok(hit, `missing narrow Focusing overlay lift for .${band}`);
    const zn = zOf(hit.body);
    assert.equal(zn, Z.JOURNEY_LOG_DIM);
    assert.ok(zn > Z.NARROW_SHELL);
    assert.ok(zn < Z.NARROW_STAGE, 'phone top bar stays reachable');
  }
});

test('Focusing lift is gated on #focus-sit-adjust being visible', () => {
  const focusingRules = rules.filter((r) =>
    r.selectors.some((s) => s.includes('#focus-sit-adjust') && s.includes('#ui-overlay'))
  );
  assert.ok(focusingRules.length >= 2);
  for (const r of focusingRules) {
    for (const s of r.selectors) {
      assert.match(s, /#focus-sit-adjust:not\(\[hidden\]\)/);
    }
  }
});

test('phone confide ear entry yields while guided / ground / custom / restore / circle overlays are open (SC-05)', () => {
  for (const panel of [...OVERLAY_PANELS, '#email-journey-restore-panel', '#focus-circle-panel']) {
    const sel = `body.ft-home-layout-v2:has(${panel}:not([hidden])) #ft-home-v2-phone-confide-entry`;
    const hit = rules.find((r) => r.selectors.includes(sel));
    assert.ok(hit, `missing confide-entry hide rule while ${panel} open`);
    assert.match(hit.body, /visibility:\s*hidden\s*!important/);
    assert.match(hit.body, /pointer-events:\s*none\s*!important/);
  }
});

test('wide/tablet Focusing pushes #moment-whisper below #focus-sit-adjust (SC-04)', () => {
  const sel =
    'body.ft-home-layout-v2:not(.ft-home-v2-phone):not(.ft-narrow-shell):has(#focus-sit-adjust:not([hidden])) #moment-whisper';
  const hit = rules.find((r) => r.selectors.includes(sel));
  assert.ok(hit, 'missing wide/tablet #moment-whisper clearance rule during Focusing');
  assert.match(hit.body, /top:\s*calc\(var\(--ft-home-v2-topbar-h,\s*48px\)\s*\+\s*56px\)\s*!important/);
});

test('phone Focusing yields #ft-home-v2-journey so Rise (#btn-focus) does not overlap it (SC-04)', () => {
  for (const band of ['ft-home-v2-phone', 'ft-narrow-shell']) {
    const sel = `body.ft-home-layout-v2.${band}:has(#focus-sit-adjust:not([hidden])) #ft-home-v2-journey`;
    const hit = rules.find((r) => r.selectors.includes(sel));
    assert.ok(hit, `missing phone journey yield rule for .${band}`);
    assert.match(hit.body, /visibility:\s*hidden\s*!important/);
    assert.match(hit.body, /pointer-events:\s*none\s*!important/);
  }
});
