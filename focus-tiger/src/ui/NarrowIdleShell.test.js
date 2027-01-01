/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');

test('narrow drawer rows have :active press (Journey log 0–1s)', () => {
  assert.match(src, /\.ft-narrow-sheet__item:active:not\(:disabled\)/);
});

test('narrow static placeholder rows do not intercept clicks (menu-full-reachability)', () => {
  assert.match(
    src,
    /\.ft-narrow-sheet__item\.is-static[\s\S]*pointer-events:\s*none/
  );
});

test('narrow ActionBar has Idle Confide ear slot (hidden until gate)', () => {
  assert.match(src, /id="ft-narrow-confide-btn"/);
  assert.match(src, /icon-confide-to-yin\.png/);
  assert.match(src, /setConfideEarVisible/);
  assert.match(src, /CONFIDE_EAR_TOOLTIP/);
  assert.match(src, /attachGlassHoverTip/);
  assert.match(src, /\.ft-narrow-action-bar__btn:active/);
});

test('narrow staged reminder panel uses transform not extra translate', () => {
  assert.match(
    src,
    /ft-narrow-stage-reminder \.reminder-pref__panel[\s\S]*transform: translateX\(-50%\) !important/
  );
  assert.match(
    src,
    /ft-narrow-stage-reminder \.reminder-pref__panel[\s\S]*translate: none !important/
  );
});

test('narrow drawer reclones heatmap after practice import (microtask + destroy unsub)', () => {
  assert.match(src, /subscribePracticeDataImported/);
  assert.match(src, /queueMicrotask\(\(\) => this\._refreshDrawerItems\(\)\)/);
  assert.match(src, /this\._unsubPracticeImport\?\.\(\)/);
});

test('narrow grabber keeps swipe aria-label but hides visible hint text', () => {
  assert.match(src, /this\.grabber\.setAttribute\('aria-label', t\('NARROW_SHEET_SWIPE_HINT'\)\)/);
  assert.match(src, /this\.grabber\.textContent = '';/);
  assert.match(src, /\.ft-narrow-grabber[\s\S]*font-size:\s*0;/);
  assert.match(src, /\.ft-narrow-grabber::before/);
});

test('R2L-02: home CTAs drop clicks while Thought Drop card is open', () => {
  assert.match(
    src,
    /body:has\(#confide-to-yin-card\.is-visible\) \.ft-narrow-home-ctas[\s\S]*pointer-events:\s*none/
  );
});

test('narrow home CTAs keep Quick · Sit · Honesty; compass lives on the corner FAB', () => {
  assert.doesNotMatch(src, /id="ft-narrow-home-sanctuary-nav"/);
  assert.match(src, /ft-sanctuary-nav-compass-fab/);
  assert.match(src, /SANCTUARY_NAV_ARIA/);
  assert.match(
    src,
    /#ft-narrow-home-quickstart[\s\S]*#ft-narrow-home-sit/
  );
});

test('home layout v2 Begin Practice wires lastHomePractice helpers (no init TDZ)', () => {
  assert.match(src, /from '\.\.\/core\/lastHomePractice\.js'/);
  assert.match(src, /beginPracticeLabelForKind/);
  assert.match(src, /readLastHomePracticeKind/);
  assert.match(src, /dispatchLastHomePracticeKind/);
});

test('H6 narrow Idle greeting and Begin Practice sit above the three balls', () => {
  assert.match(src, /id="ft-narrow-home-idle-greeting"/);
  assert.match(src, /id="ft-narrow-home-begin-practice"/);
  assert.match(src, /id="ft-narrow-home-idle-greeting"[^>]*hidden aria-hidden="true" style="display: none !important;"/);
  assert.match(src, /this\.greetingEl\.hidden = true;/);
  assert.match(src, /HOME_BEGIN_PRACTICE/);
  assert.match(src, /data-proxy="sit"/);
  assert.match(
    src,
    /ft-narrow-idle-shell\.is-arrival-quick #ft-narrow-home-begin-practice/
  );
  assert.match(src, /pointer-events: none/);
});

test('5173-21: narrow Sit options rows are per-row cards under .ft-narrow-sheet', () => {
  assert.match(
    src,
    /\.ft-narrow-sheet \.ft-pref-card \{[\s\S]*background:\s*transparent/
  );
  assert.match(src, /\.ft-narrow-sheet \.ft-pref-card \{[\s\S]*border:\s*none/);
  assert.match(
    src,
    /\.ft-narrow-sheet \.ft-pref-card__items \{[\s\S]*gap:\s*8px/
  );
  assert.match(
    src,
    /\.ft-narrow-sheet \.ft-pref-card__items > li\.ft-secondary-menu-row[\s\S]*background:\s*rgba\(255,\s*252,\s*245,\s*0\.96\)/
  );
  assert.match(
    src,
    /\.ft-narrow-sheet \.ft-pref-card__items > li\.ft-secondary-menu-row[\s\S]*border:\s*1px solid rgba\(139,\s*115,\s*85,\s*0\.12\)/
  );
  assert.match(
    src,
    /\.ft-narrow-sheet \.ft-pref-card__items > li\.ft-secondary-menu-row[\s\S]*border-radius:\s*18px/
  );
});

test('openSheet dismisses idle visual-primary overlays before opening drawer', () => {
  assert.match(src, /_dismissIdleVisualPrimaryOverlays/);
  assert.match(
    src,
    /openSheet\(\) \{[\s\S]*_dismissIdleVisualPrimaryOverlays\(\);[\s\S]*this\._sheetOpen = true/
  );
  assert.match(src, /clearStage\(\) \{[\s\S]*_dismissIdleVisualPrimaryOverlays\(\)/);
});
