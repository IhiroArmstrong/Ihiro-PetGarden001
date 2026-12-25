/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Marketing B1 static contract: phone-portrait responsive rules for the 5 marketing pages.
// Brief: focus-tiger/docs/task-briefs/task-marketing-b1-responsive.md

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const dir = dirname(fileURLToPath(import.meta.url));
const pages = ['index.html', 'ja.html', 'privacy.html', 'wellness.html', '404.html'];
const html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(dir, p), 'utf8')]));
const css = readFileSync(join(dir, 'styles.css'), 'utf8');

function block(source, header) {
  const start = source.indexOf(header);
  assert.notEqual(start, -1, 'missing ' + header);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('unbalanced ' + header);
}

describe('marketing-site B1 responsive contract', () => {
  it('gives every page a device-width viewport with safe-area cover', () => {
    for (const p of pages) {
      assert.match(
        html[p],
        /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" \/>/,
        p
      );
    }
  });

  it('keeps the brand manifesto sentence unchanged on EN and JA', () => {
    const line = '<p class="hero-manifesto">What Makes Us Human Is Still Within Us.</p>';
    assert.ok(html['index.html'].includes(line));
    assert.ok(html['ja.html'].includes(line));
  });

  it('sizes touch targets to at least 44px only for coarse pointers', () => {
    const coarse = block(css, '@media (pointer: coarse)');
    for (const sel of ['.lang-switch a', '.mail-hint a', '.legal-links a', '.cta-primary']) {
      assert.ok(coarse.includes(sel), sel);
    }
    assert.match(coarse, /min-height:\s*44px/);
    assert.match(coarse, /min-width:\s*44px/);
  });

  it('applies hover visuals only on hover-capable fine pointers, keeping keyboard focus styles', () => {
    const hover = block(css, '@media (hover: hover) and (pointer: fine)');
    const outside = css.replace(hover, '');
    assert.doesNotMatch(outside, /:hover/);
    assert.match(outside, /\.cta-primary:focus-visible/);
    assert.match(hover, /\.cta-primary:hover/);
  });

  it('respects safe-area insets and keeps media within its container', () => {
    assert.match(css, /env\(safe-area-inset-left, 0px\)/);
    assert.match(css, /env\(safe-area-inset-bottom, 0px\)/);
    assert.match(css, /img,\s*svg,\s*video,\s*iframe\s*\{\s*max-width:\s*100%;/);
  });

  it('never links straight to a DMG download', () => {
    for (const p of pages) assert.doesNotMatch(html[p], /\.dmg\b/i, p);
  });

  it('lays the hero out in two calm columns on Mac widescreen so the CTA and trust badges clear the fold', () => {
    const wide = block(css, '@media (min-width: 1024px) {\n  .page:has(> .hero)');
    assert.match(wide, /\.hero\s*\{[^}]*display:\s*grid/);
    assert.match(wide, /grid-template-columns:\s*minmax\(0,\s*20rem\)\s*minmax\(0,\s*36rem\)/);
    assert.match(wide, /\.hero > \.hero-yin\s*\{[^}]*grid-column:\s*1/);
    // Narrow screens keep the original stacked hero.
    const narrow = css.slice(0, css.indexOf('@media (min-width: 1024px) {\n  .page:has(> .hero)'));
    assert.doesNotMatch(narrow, /\.hero\s*\{[^}]*display:\s*grid/);
  });

  it('keeps the early-access CTA copy and adds no DMG link or absolute-privacy claim', () => {
    assert.match(html['index.html'], /class="cta-primary"[^>]*>Get early access</);
    assert.match(html['ja.html'], /class="cta-primary"[^>]*>早期アクセスを申し込む</);
    for (const p of ['index.html', 'ja.html']) {
      assert.doesNotMatch(html[p], /\.dmg\b/i, p);
      assert.doesNotMatch(html[p], /completely private/i, p);
    }
    const badges = html['index.html'].match(/<ul class="hero-trust-badges"[\s\S]*?<\/ul>/);
    assert.ok(badges);
    assert.equal((badges[0].match(/<li>/g) || []).length, 3);
  });
});
