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
const read = (rel) => readFileSync(join(here, rel), 'utf8');

const BARE_RED = /#(?:8a4a3a|6b3a2a|6b2e24)\b/i;
const TOKEN = 'var(--samatia-notice-error-text)';

const PREF_PANELS = [
  ['HealthShortcutLogPreferenceUI.js', '.health-shortcut-pref__status'],
  ['PresenceFieldPreferenceUI.js', '.presence-field-pref__status'],
  ['MindflowNebulaPreferenceUI.js', '.mindflow-nebula-pref__status']
];

test('preference save-failed status rows use the error text token, no bare red', () => {
  for (const [file, selector] of PREF_PANELS) {
    const src = read(file);
    assert.doesNotMatch(src, /#8a4a3a\b/i, file);
    const block = src.slice(src.indexOf(selector + ' {'));
    const rule = block.slice(0, block.indexOf('}'));
    assert.ok(rule.includes(`color: ${TOKEN};`), `${file} ${selector} should use ${TOKEN}`);
  }
});

test('preference save-failed status rows are only shown for save failures', () => {
  for (const [file] of PREF_PANELS) {
    const src = read(file);
    const shown = src.match(/this\.statusEl\.hidden = false;/g) || [];
    assert.equal(shown.length, 1, `${file}: status line shown from exactly one (failure) path`);
    assert.match(src, /this\.statusEl\.hidden = false;\s*this\.statusEl\.textContent = t\('[A-Z_]+_SAVE_FAILED'\);/);
  }
});

test('shared notice css upgrades the three preference status rows and art error notices', () => {
  const css = read('../styles/samatia-notice-box.css');
  for (const [, selector] of PREF_PANELS) {
    assert.ok(css.includes(`${selector}:not([hidden]),`), selector);
  }
  assert.ok(css.includes(".art-collection-panel__notice[data-kind='error']:not([hidden]) {"));
  assert.doesNotMatch(css, /\.art-collection-panel__notice:not/);
});

test('art collection notice drops bare #6b3a2a and marks only failures as error', () => {
  const src = read('ArtCollectionPanelUI.js');
  assert.doesNotMatch(src, /#6b3a2a\b/i);
  assert.equal((src.match(/card\.notice\.textContent =/g) || []).length, 1, 'notice text only written inside _setNotice');
  assert.match(src, /if \(kind === 'error'\) card\.notice\.dataset\.kind = 'error';/);
  assert.match(src, /else delete card\.notice\.dataset\.kind;/);
  const calls = [...src.matchAll(/this\._setNotice\(\s*card,[\s\S]*?'(error|info|success)'\s*\)/g)].map((m) => m[1]);
  assert.deepEqual(calls.sort(), ['error', 'error', 'error', 'error', 'info', 'info', 'info', 'success'].sort());
});

test('local practice overwrite heading uses the error text token, not boxed', () => {
  const src = read('LocalPracticeDataUI.js');
  assert.match(src, /\.local-practice-data__heading \{[^}]*color: var\(--samatia-notice-error-text\);/s);
  assert.doesNotMatch(src, /__heading \{[^}]*#6b2e24/s);
  const css = read('../styles/samatia-notice-box.css');
  assert.doesNotMatch(css, /local-practice-data__heading/);
});

test('the five panels keep no audited bare red literal', () => {
  for (const file of [
    'ArtCollectionPanelUI.js',
    'HealthShortcutLogPreferenceUI.js',
    'PresenceFieldPreferenceUI.js',
    'MindflowNebulaPreferenceUI.js'
  ]) {
    assert.doesNotMatch(read(file), BARE_RED, file);
  }
});
