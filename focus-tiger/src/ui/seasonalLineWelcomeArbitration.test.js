/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Mac widescreen first visit: the flower-blow welcome bubble covered the middle
// of the seasonal line (#seasonal-theme-whisper). Lock the yield rule and the
// wiring that defers / parks the line while the bubble is on screen and shows
// it again (dismiss control intact) once the bubble leaves.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shouldSeasonalLineYieldToWelcome } from './SeasonalThemeChromeUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'SeasonalThemeChromeUI.js'), 'utf8');

function fakeDoc(bubble) {
  return { getElementById: (id) => (id === 'flower-blow-welcome-bubble' ? bubble : null) };
}
function fakeBubble(over = {}) {
  return {
    isConnected: true,
    hidden: false,
    style: {},
    getAttribute: () => null,
    ...over
  };
}

test('wide + welcome bubble on screen → seasonal line yields', () => {
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble()), 1280), true);
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble()), 1440), true);
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble()), 900), true);
});

test('welcome bubble gone → seasonal line no longer yields', () => {
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(null), 1280), false);
  assert.equal(
    shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble({ isConnected: false })), 1280),
    false
  );
});

test('hidden welcome bubble does not hold the seasonal line back', () => {
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble({ hidden: true })), 1280), false);
  assert.equal(
    shouldSeasonalLineYieldToWelcome(
      fakeDoc(fakeBubble({ getAttribute: (n) => (n === 'aria-hidden' ? 'true' : null) })),
      1280
    ),
    false
  );
  assert.equal(
    shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble({ style: { display: 'none' } })), 1280),
    false
  );
});

test('narrow viewports (<900px) keep existing behaviour', () => {
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble()), 899), false);
  assert.equal(shouldSeasonalLineYieldToWelcome(fakeDoc(fakeBubble()), 375), false);
});

test('sync defers the line while yielding and does not consume the once-per-day slot', () => {
  const syncBody = src.slice(src.indexOf('  sync(active'), src.indexOf('  clear() {'));
  assert.match(syncBody, /if \(this\._yieldsToWelcome\(\)\) \{[\s\S]*?this\._deferredWhisper = \{[\s\S]*?this\._startWelcomeWatch\(\);[\s\S]*?return;/);
  const deferIdx = syncBody.indexOf('this._deferredWhisper = {');
  const markIdx = syncBody.indexOf('markSeasonalWhisperShown(');
  assert.ok(deferIdx > 0 && markIdx > deferIdx, 'defer branch must return before marking shown');
  assert.match(syncBody.slice(deferIdx, markIdx), /return;/);
});

test('line already up is parked (not dismissed) when the welcome bubble appears', () => {
  const rec = src.slice(src.indexOf('  _reconcileWelcomeYield() {'));
  assert.match(rec, /this\._parkedWhisper = \{[\s\S]*?this\.hideWhisper\(\{ immediate: true \}\);/);
  // Parked line comes back once the bubble leaves.
  assert.match(rec, /if \(this\._parkedWhisper\) \{[\s\S]*?this\._showWhisper\(parked\.text, parked\.lineId\);/);
  // Deferred line shows and only then marks the once-per-day slot.
  assert.match(
    rec,
    /if \(this\._deferredWhisper\) \{[\s\S]*?this\._showWhisper\(pending\.text, pending\.lineId\);\s*markSeasonalWhisperShown\(/
  );
});

test('watch observes bubble mount/unmount and restored line keeps its × dismiss', () => {
  assert.match(src, /new MutationObserver\(\(\) => this\._reconcileWelcomeYield\(\)\)/);
  assert.match(src, /this\.overlayEl\.appendChild\(root\);\s*this\._whisper = root;\s*this\._startWelcomeWatch\(\);/);
  // The restored line is built by the normal _showWhisper path, which wires ×.
  assert.match(src, /dismiss\.dataset\.testid = 'seasonal-theme-whisper-dismiss';/);
  assert.match(src, /dismiss\.addEventListener\('click'[\s\S]*?this\.hideWhisper\(\);/);
  // Yield never uses display:none / visibility:hidden on the line.
  const rec = src.slice(src.indexOf('  _reconcileWelcomeYield() {'), src.indexOf('  _injectStyles() {'));
  assert.doesNotMatch(rec, /display\s*[:=]\s*'?none|visibility\s*[:=]\s*'?hidden/);
});
