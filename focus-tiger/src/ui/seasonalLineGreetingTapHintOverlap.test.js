/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'SeasonalThemeChromeUI.js'), 'utf8');
const W = '$' + '{WHISPER_ID}';

test('seasonal line on screen hides home greeting banner and idle tap hint (wide only)', () => {
  const i = src.indexOf('body:has(#' + W + '.is-visible) #in-app-reminder-banner,');
  assert.ok(i > 0, 'greeting banner rule missing');
  const media = src.lastIndexOf('@media (min-width: 900px)', i);
  assert.ok(media > 0 && i - media < 80, 'rule must be wide-only (>=900px)');
  const tail = src.slice(i, i + 300);
  assert.ok(tail.includes('body:has(#' + W + '.is-visible) .idle-yin-tap-anchor__hint'));
  assert.match(tail, /visibility: hidden !important;/);
});

test('rule lives inside the injected seasonal whisper stylesheet', () => {
  const styleStart = src.indexOf('s.id = WHISPER_STYLE_ID');
  const rule = src.indexOf('body:has(#' + W + '.is-visible) #in-app-reminder-banner');
  assert.ok(styleStart > 0 && rule > styleStart);
});

test('does not touch hidden attribute, seen flags or timers of greeting / tap hint', () => {
  assert.doesNotMatch(src, /in-app-reminder-banner[^\n]*\.hidden\s*=/);
  assert.doesNotMatch(src, /idle-yin-tap-hint\.v1/);
});
