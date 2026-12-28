/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guard: panel primary buttons share the home "Begin Practice" ochre-gold tokens,
 * and the co-practice continue slot uses the warm cream secondary tokens.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  PRIMARY_BTN_BORDER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(path.join(here, name), 'utf8');

/** Return the body of the first CSS rule whose selector text matches. */
function ruleBody(src, selector) {
  const idx = src.indexOf(selector + ' {');
  assert.notEqual(idx, -1, 'missing rule ' + selector);
  const open = src.indexOf('{', idx);
  // Skip `}` that close `${...}` interpolations inside the rule body.
  let close = src.indexOf('}', open);
  while (close !== -1 && /\$\{[^}]*$/.test(src.slice(open, close))) {
    close = src.indexOf('}', close + 1);
  }
  return src.slice(open + 1, close);
}

const LEGACY_BACKGROUNDS = [
  /background:\s*#2c1f14/,
  /background:\s*rgba\(74, 58, 40, 0\.88\)/,
  /background:\s*rgba\(12, 18, 22, 0\.42\)/,
  /background:\s*rgba\(18, 26, 32, 0\.52\)/,
  /background:\s*rgba\(236, 244, 238, 0\.92\)/
];

test('buttonStyles exports the exact shared tokens', () => {
  assert.equal(PRIMARY_BTN_BG, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
  assert.equal(PRIMARY_BTN_BG_HOVER, 'linear-gradient(180deg, rgb(174, 139, 54) 0%, rgb(150, 118, 39) 100%)');
  assert.equal(PRIMARY_BTN_TEXT, '#fffaf2');
  assert.equal(PRIMARY_BTN_BORDER, 'transparent');
  assert.equal(SECONDARY_BTN_BG, 'rgba(255, 252, 245, 0.78)');
  assert.equal(SECONDARY_BTN_BG_HOVER, 'rgba(255, 252, 245, 0.92)');
  assert.equal(SECONDARY_BTN_BORDER, 'rgba(139, 115, 85, 0.28)');
  assert.equal(SECONDARY_BTN_TEXT, '#2c1f14');
});

const primaryCases = [
  ['ConfideToYinUI.js', '.confide-to-yin__btn--primary', '.confide-to-yin__btn--primary:hover:not(:disabled)'],
  ['NewsletterCaptureUI.js', '.newsletter-capture__btn--primary', '.newsletter-capture__btn--primary:hover:not(:disabled)'],
  ['InAppFeedbackModalUI.js', '.in-app-feedback__submit', '.in-app-feedback__submit:hover:not(:disabled)'],
  ['PracticeImprintCardUI.js', '.practice-imprint-card__btn--primary', '.practice-imprint-card__btn--primary:hover']
];

for (const [file, selector, hoverSelector] of primaryCases) {
  test(file + ' primary button uses shared ochre-gold tokens', () => {
    const src = read(file);
    assert.match(src, /from '\.\/buttonStyles\.js'/);
    const body = ruleBody(src, selector);
    assert.match(body, /background:\s*\$\{PRIMARY_BTN_BG\}/);
    assert.match(body, /color:\s*\$\{PRIMARY_BTN_TEXT\}/);
    assert.match(body, /\$\{PRIMARY_BTN_BORDER\}/);
    assert.match(ruleBody(src, hoverSelector), /background:\s*\$\{PRIMARY_BTN_BG_HOVER\}/);
    for (const legacy of LEGACY_BACKGROUNDS) {
      assert.doesNotMatch(body, legacy, file + ' still uses a legacy button background');
    }
  });
}

test('CoPracticeContinueSlotChrome continue slot uses warm cream secondary tokens', () => {
  const src = read('CoPracticeContinueSlotChrome.js');
  assert.match(src, /from '\.\/buttonStyles\.js'/);
  const body = ruleBody(src, '.session-start-dock__continue-slot');
  assert.match(body, /background:\s*\$\{SECONDARY_BTN_BG\}/);
  assert.match(body, /border:\s*1px solid \$\{SECONDARY_BTN_BORDER\}/);
  assert.match(body, /color:\s*\$\{SECONDARY_BTN_TEXT\}/);
  const hover = ruleBody(src, '.session-start-dock__continue-slot:hover');
  assert.match(hover, /background:\s*\$\{SECONDARY_BTN_BG_HOVER\}/);
  for (const legacy of LEGACY_BACKGROUNDS) {
    assert.doesNotMatch(body, legacy);
    assert.doesNotMatch(hover, legacy);
  }
});

test('no legacy button background remains anywhere in the five files', () => {
  for (const file of [
    'ConfideToYinUI.js',
    'NewsletterCaptureUI.js',
    'InAppFeedbackModalUI.js',
    'CoPracticeContinueSlotChrome.js',
    'PracticeImprintCardUI.js'
  ]) {
    const src = read(file);
    for (const legacy of LEGACY_BACKGROUNDS) {
      assert.doesNotMatch(src, legacy, file + ' contains legacy button background ' + legacy);
    }
  }
});
