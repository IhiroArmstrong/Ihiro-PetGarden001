/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guard: the Support modal fallback primary CTA (.yin-support-card__cta--primary /
 * --cushion) no longer paints the legacy warm terracotta gradient and shares the
 * Begin Practice ochre-gold tokens from buttonStyles.js. The visible beige card
 * CTAs and the #2821 :lang(ja) phrase wrapping stay untouched.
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
  PRIMARY_BTN_BORDER
} from './buttonStyles.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, 'SupportYinModalUI.js'), 'utf8');

/** Body of the CSS rule whose selector list contains `selector` (handles grouped selectors and `${...}`). */
function ruleBody(selector) {
  const re = /([^{}]+)\{([^{}]*(?:\$\{[^{}]*\}[^{}]*)*)\}/g;
  for (const m of src.matchAll(re)) {
    const selectors = m[1].split(',').map((s) => s.trim().split(/\s+/).pop());
    if (selectors.includes(selector)) return m[2];
  }
  assert.fail('missing rule ' + selector);
}

test('SupportYinModalUI imports the shared ochre-gold primary tokens', () => {
  assert.match(
    src,
    /import \{[^}]*PRIMARY_BTN_BG,[^}]*PRIMARY_BTN_BG_HOVER,[^}]*PRIMARY_BTN_BORDER,[^}]*PRIMARY_BTN_TEXT[^}]*\} from '\.\/buttonStyles\.js'/
  );
  assert.equal(PRIMARY_BTN_BG, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
  assert.equal(PRIMARY_BTN_BG_HOVER, 'linear-gradient(180deg, rgb(174, 139, 54) 0%, rgb(150, 118, 39) 100%)');
});

test('Support modal fallback primary CTA uses the ochre-gold tokens', () => {
  const body = ruleBody('.yin-support-card__cta--primary');
  assert.match(body, /background:\s*\$\{PRIMARY_BTN_BG\}/);
  assert.match(body, /color:\s*\$\{PRIMARY_BTN_TEXT\}/);
  assert.match(body, /border:\s*1px solid \$\{PRIMARY_BTN_BORDER\}/);
  const hover = ruleBody('.yin-support-card__cta--primary:hover');
  assert.match(hover, /background:\s*\$\{PRIMARY_BTN_BG_HOVER\}/);
});

test('SupportYinModalUI has no legacy warm terracotta primary colors', () => {
  for (const legacy of [/#c47a4e/i, /#8f4a2c/i, /#b5623a/i, /--color-cta-top/, /--color-cta-bottom/]) {
    assert.doesNotMatch(src, legacy, 'still contains ' + legacy);
  }
});

test('visible beige card CTAs stay beige', () => {
  assert.equal((src.match(/ctaVariant:\s*'beige'/g) || []).length, 4);
  const beige = ruleBody('.yin-support-card__cta--beige');
  assert.match(beige, /#ede0c4/);
  assert.doesNotMatch(beige, /PRIMARY_BTN_/);
});

test('#2821 :lang(ja) phrase wrapping and single-line CTA rules stay intact', () => {
  assert.match(src, /word-break:\s*auto-phrase/);
  assert.match(src, /overflow-wrap:\s*anywhere/);
  assert.match(src, /line-break:\s*strict/);
  assert.match(src, /:lang\(ja\) \.yin-support-card__cta \{[\s\S]*?white-space:\s*nowrap/);
  assert.match(src, /:lang\(ja\) \.yin-support-modal \{[\s\S]*?width:\s*min\(980px/);
});
