/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Static guard for the global [hidden] rule in src/styles/hidden-attribute.css.
// Keeps the rule wired, the three intentional fade-out exclusions accurate,
// and fails when a new [hidden] fade-out rule appears without being registered.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..');
const rootDir = join(srcDir, '..');
const cssPath = join(srcDir, 'styles', 'hidden-attribute.css');
const indexPath = join(rootDir, 'index.html');

/** Intentional fade-out exceptions: root class -> source file that styles [hidden] with opacity. */
const FADE_OUT_EXCEPTIONS = [
  { cls: 'focus-circle-presence', file: 'ui/FocusCirclePresenceChrome.js' },
  { cls: 'focus-circle-witness', file: 'ui/FocusCircleWitnessChrome.js' },
  { cls: 'quiet-together-lanterns', file: 'ui/QuietTogetherLanternsChrome.js' }
];

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

test('hidden-attribute.css declares the global [hidden] rule with the registered exclusions and is linked in index.html', () => {
  assert.ok(existsSync(cssPath), 'src/styles/hidden-attribute.css must exist');
  const css = stripComments(readFileSync(cssPath, 'utf8'));
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  assert.equal(rules.length, 1, 'expected exactly one CSS rule');
  const selector = rules[0][1].trim();
  assert.match(selector, /^\[hidden\]/);
  assert.match(rules[0][2], /display\s*:\s*none\s*!important\s*;/);
  const excluded = [...selector.matchAll(/:not\(\.([a-z0-9_-]+)\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(excluded, FADE_OUT_EXCEPTIONS.map((e) => e.cls).sort());
  // Only [hidden] + :not(.class) parts, nothing else that would narrow the scope.
  assert.equal(selector.replace(/\[hidden\]|:not\(\.[a-z0-9_-]+\)/g, '').trim(), '');

  const html = readFileSync(indexPath, 'utf8');
  assert.match(html, /<link\s+rel="stylesheet"\s+href="\/src\/styles\/hidden-attribute\.css"\s*\/?>/);
});

test('each registered fade-out exception still exists and still fades [hidden] via opacity', () => {
  for (const { cls, file } of FADE_OUT_EXCEPTIONS) {
    const src = readFileSync(join(srcDir, file), 'utf8');
    assert.ok(src.includes("className = '" + cls + "'"), file + ' no longer assigns class "' + cls + '"');
    const block = src.match(new RegExp('\\.' + cls + '\\[hidden\\]\\s*\\{([^}]*)\\}'));
    assert.ok(block, file + ' no longer styles .' + cls + '[hidden]');
    assert.match(block[1], /opacity\s*:\s*0\s*;/, '.' + cls + '[hidden] no longer fades with opacity: 0');
    assert.doesNotMatch(block[1], /display\s*:\s*none/, '.' + cls + '[hidden] now uses display:none; drop it from the exclusion list');
  }
});

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|css|html)$/.test(name) && !/\.test\.js$/.test(name)) out.push(p);
  }
  return out;
}

/** Split a selector list on top-level commas. */
function splitSelectors(sel) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of sel) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** True when the selector's subject (rightmost compound) carries a bare [hidden]. */
function subjectIsHidden(selector) {
  // Drop functional pseudo arguments so ancestor conditions like :not([hidden]) do not count.
  let s = selector;
  let prev;
  do {
    prev = s;
    s = s.replace(/:(?:not|has|is|where)\([^()]*\)/g, '');
  } while (s !== prev);
  const subject = s.split(/[\s>+~]+/).filter(Boolean).pop() || '';
  return /\[hidden\]/.test(subject);
}

test('every [hidden] fade-out rule in src/ is registered as an exclusion', () => {
  const registered = new Set(FADE_OUT_EXCEPTIONS.map((e) => e.cls));
  const unregistered = [];
  let seen = 0;
  for (const file of [...walk(srcDir), indexPath]) {
    if (file === cssPath) continue;
    const text = stripComments(readFileSync(file, 'utf8'));
    const ruleRe = /([^{};]+)\{([^{}]*)\}/g;
    let m;
    while ((m = ruleRe.exec(text))) {
      const sel = m[1];
      const body = m[2];
      if (!sel.includes('[hidden]')) continue;
      if (/display\s*:\s*none/.test(body)) continue;
      // Fade-out = the hidden element is made invisible via opacity 0 (a partial
      // opacity such as 0.45 is a dimmed state, not a fade, and is hidden anyway).
      const fades = /opacity\s*:\s*0(?:\.0+)?\s*(?:!important\s*)?(?:;|$)/.test(body.trim());
      if (!fades) continue;
      for (const part of splitSelectors(sel.replace(/\s+/g, ' '))) {
        if (!part.includes('[hidden]') || !subjectIsHidden(part)) continue;
        const cls = (part.match(/\.([a-zA-Z0-9_-]+)\[hidden\]/) || [])[1];
        if (cls && registered.has(cls)) {
          seen++;
          continue;
        }
        unregistered.push(relative(rootDir, file) + ': ' + part + ' { ' + body.trim().replace(/\s+/g, ' ') + ' }');
      }
    }
  }
  assert.equal(seen, FADE_OUT_EXCEPTIONS.length, 'scanner should find each registered fade-out rule exactly once');
  assert.deepEqual(
    unregistered,
    [],
    'Unregistered [hidden] fade rules found. Either add display:none to them, or register the class in hidden-attribute.css exclusions and FADE_OUT_EXCEPTIONS.'
  );
});
