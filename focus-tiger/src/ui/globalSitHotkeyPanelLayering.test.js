/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 375 "Sit from any app" (#global-sit-hotkey-preference-panel) must paint above
 * the narrow idle shell that hosts Begin Practice and the bottom home icons.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Z, REGISTERED_Z_VALUES } from './zIndexLayers.js';

const src = readFileSync(
  new URL('./GlobalSitHotkeyPreferenceUI.js', import.meta.url),
  'utf8'
);

function panelRule() {
  const m = src.match(/\.global-sit-hotkey-pref__panel \{([\s\S]*?)\n\s*\}/);
  assert.ok(m, 'panel CSS rule present');
  return m[1];
}

test('global sit hotkey panel uses a registered token above the narrow shell and staged home chrome', () => {
  const rule = panelRule();
  assert.match(rule, /z-index: \$\{Z\.REMINDER_PANEL\};/);
  assert.doesNotMatch(rule, /z-index:\s*\d/, 'no bare z-index literal');
  assert.doesNotMatch(rule, /!important/);
  assert.ok(REGISTERED_Z_VALUES.has(Z.REMINDER_PANEL));
  // #ft-narrow-idle-shell is NARROW_SHELL (30) and contains Begin Practice +
  // bottom home icons; staged companion/reminder/sound chrome is NARROW_STAGE (32).
  assert.ok(Z.REMINDER_PANEL > Z.NARROW_SHELL);
  assert.ok(Z.REMINDER_PANEL > Z.NARROW_STAGE);
  assert.ok(Z.REMINDER_PANEL > Z.GLASS_CARD);
  // Toasts stay above the preference card.
  assert.ok(Z.REMINDER_PANEL < Z.TOAST);
});

test('global sit hotkey panel keeps a safe max-height, scrolls, and stays clear of the 48px topbar', () => {
  const rule = panelRule();
  assert.match(rule, /position: fixed;/);
  assert.match(rule, /bottom: max\(16px, env\(safe-area-inset-bottom\)\);/);
  assert.match(
    rule,
    /max-height: calc\(100dvh - max\(16px, env\(safe-area-inset-bottom\)\) - 64px\);/
  );
  assert.match(rule, /overflow-y: auto;/);
  assert.match(rule, /box-sizing: border-box;/);
  // Bottom offset (>=16) + 64px reserve => top edge >= 80px > 48px topbar.
  const reserve = 64;
  assert.ok(16 + reserve > 48);
});

test('global sit hotkey panel never overflows horizontally on narrow viewports', () => {
  const rule = panelRule();
  assert.match(rule, /width: min\(320px, calc\(100vw - 32px\)\);/);
  assert.match(rule, /max-width: calc\(100vw - 32px\);/);
  assert.match(rule, /right: max\(16px, env\(safe-area-inset-right\)\);/);
});

test('outside-click dismissal treats the panel as inside even when it left this.root', () => {
  const handler = src.match(/this\._onDocPointer = \(event\) => \{([\s\S]*?)\n    \};/);
  assert.ok(handler, 'document pointerdown handler present');
  const body = handler[1];
  assert.match(body, /if \(this\.root\.contains\(target\)\) return;/);
  assert.match(body, /if \(this\.panel\.contains\(target\)\) return;/);
  assert.ok(
    body.indexOf('this.panel.contains(target)') < body.indexOf('this.closePanel()'),
    'panel containment is checked before closing'
  );
});
