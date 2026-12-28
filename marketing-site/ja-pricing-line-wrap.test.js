/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T50 P2-1: Japanese pricing cards on /ja.html broke mid-word at 1440x900
// (e.g. 使えま / す。, Local AI コ / ンパニオン) because auto-phrase only applied at <=480px
// and never covered .pricing-points. Lock a top-level :lang(ja) phrase-wrap rule.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const dir = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(dir, 'styles.css'), 'utf8');
const ja = readFileSync(join(dir, 'ja.html'), 'utf8');
const en = readFileSync(join(dir, 'index.html'), 'utf8');

/** Rules outside any at-rule block, as { selectors, body }. */
function topLevelRules(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let depth = 0;
  let start = 0;
  let inAt = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') {
      if (depth === 0) {
        const header = text.slice(start, i).trim();
        inAt = header.startsWith('@');
        if (!inAt) rules.push({ selectors: header, bodyStart: i + 1 });
      }
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        if (!inAt && rules.length && rules[rules.length - 1].body === undefined) {
          rules[rules.length - 1].body = text.slice(rules[rules.length - 1].bodyStart, i);
        }
        start = i + 1;
      }
    }
  }
  return rules;
}

function splitSelectors(header) {
  return header.split(',').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const top = topLevelRules(css);
const jaWrapRules = top.filter(
  (r) =>
    splitSelectors(r.selectors).some((s) => s.includes(':lang(ja)')) &&
    /word-break:\s*auto-phrase/.test(r.body || '')
);

describe('marketing-site Japanese pricing card line wrap (T50 P2-1)', () => {
  it('keeps the Japanese page lang="ja" and the English page lang="en"', () => {
    assert.match(ja, /<html lang="ja">/);
    assert.match(en, /<html lang="en">/);
    assert.match(ja, /class="pricing-points"/);
  });

  it('applies phrase-aware wrapping to pricing cards at every viewport', () => {
    assert.equal(jaWrapRules.length, 1, 'expected one top-level :lang(ja) auto-phrase rule');
    const rule = jaWrapRules[0];
    const selectors = splitSelectors(rule.selectors);
    for (const sel of [
      ':lang(ja) .pricing-card',
      ':lang(ja) .pricing-card h3',
      ':lang(ja) .pricing-card p',
      ':lang(ja) .pricing-points',
      ':lang(ja) .pricing-points li',
    ]) {
      assert.ok(selectors.includes(sel), 'missing selector ' + sel);
    }
    assert.match(rule.body, /word-break:\s*auto-phrase\s*;/);
    assert.match(rule.body, /overflow-wrap:\s*anywhere\s*;/);
    assert.match(rule.body, /line-break:\s*strict\s*;/);
  });

  it('does not leak the phrase-wrap rule onto non-Japanese selectors', () => {
    for (const rule of jaWrapRules) {
      for (const sel of splitSelectors(rule.selectors)) {
        assert.ok(sel.startsWith(':lang(ja)'), 'selector not scoped to :lang(ja): ' + sel);
        assert.match(sel, /\.pricing-/);
      }
    }
  });

  it('keeps the existing <=480px Japanese auto-phrase contract', () => {
    const start = css.indexOf('@media (max-width: 480px) {\n  /* Japanese body copy');
    assert.notEqual(start, -1, 'mobile Japanese auto-phrase block missing');
    const mobile = css.slice(start, css.indexOf('\n}', start) + 2);
    assert.match(mobile, /html\[lang="ja"\] \.lead,/);
    assert.match(mobile, /word-break:\s*auto-phrase\s*;/);
  });
});
