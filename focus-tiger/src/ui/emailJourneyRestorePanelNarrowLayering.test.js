/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 375 "Sign in with email" (#email-journey-restore-panel) must paint above the
 * narrow idle shell that hosts Begin Practice and the bottom home icons, even
 * though the glass-card deck writes an inline z-index of 18/19.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z, REGISTERED_Z_VALUES } from './zIndexLayers.js';

const src = readFileSync(
  new URL('./EmailJourneyRestorePanelUI.js', import.meta.url),
  'utf8'
);

const LIFT =
  /body > \.email-journey-restore-panel:not\(\[data-pref-sheet-embed='1'\]\) \{([\s\S]*?)\n\s*\}/;

test('standalone email sign-in panel is lifted above the narrow shell with a registered token', () => {
  const m = src.match(LIFT);
  assert.ok(m, 'standalone lift rule present');
  assert.match(m[1], /z-index: \$\{Z\.REMINDER_PANEL\} !important;/);
  assert.doesNotMatch(m[1], /z-index:\s*\d/, 'no bare z-index literal');
  assert.ok(REGISTERED_Z_VALUES.has(Z.REMINDER_PANEL));
  // Deck inline values are GLASS_CARD (18) / GLASS_CARD_FRONT (19).
  assert.ok(Z.REMINDER_PANEL > Z.GLASS_CARD_FRONT);
  // #ft-narrow-idle-shell is NARROW_SHELL (30); staged home chrome is NARROW_STAGE (32).
  assert.ok(Z.REMINDER_PANEL > Z.NARROW_SHELL);
  assert.ok(Z.REMINDER_PANEL > Z.NARROW_STAGE);
  // Toasts stay above the sign-in panel.
  assert.ok(Z.REMINDER_PANEL < Z.TOAST);
});

test('lift only targets the body-mounted panel, never a Preferences sheet embed', () => {
  const m = src.match(LIFT);
  assert.ok(m);
  // body > excludes panels re-homed into .ft-pref-sheet-page; the :not() guard
  // additionally skips any panel flagged as a sheet embed.
  assert.match(src, /body > \.email-journey-restore-panel:not\(\[data-pref-sheet-embed='1'\]\)/);
});

test('base panel rule keeps its original dock token and safe sizing', () => {
  const base = src.match(/\n\s*\.email-journey-restore-panel \{([\s\S]*?)\n\s*\}/);
  assert.ok(base, 'base rule present');
  assert.match(base[1], /z-index: \$\{Z\.DOCK\};/);
  assert.match(base[1], /width: min\(480px, calc\(100vw - 32px\)\);/);
  assert.match(base[1], /max-height: min\(78vh, calc\(100dvh - 120px\)\);/);
  assert.match(base[1], /overflow: auto;/);
});
