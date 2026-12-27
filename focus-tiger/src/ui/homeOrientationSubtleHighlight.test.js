/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Home · subtle orientation highlight (D1–D4): mapping, single mark, DOM order preserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  HOME_ORIENTATION_HIGHLIGHT_ATTR,
  HOME_ORIENTATION_HIGHLIGHT_TARGETS,
  applyHomeOrientationHighlight,
  resolveHomeOrientationHighlightSelector
} from './homeOrientationSubtleHighlight.js';
import { COLD_START_GOAL_CHOICE_LOCAL_KEY } from '../core/coldStartGoalGate.js';

class El {
  constructor(tag, id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.children = [];
    this.parent = null;
    this.attrs = new Map();
  }
  append(...kids) {
    for (const k of kids) {
      k.parent = this;
      this.children.push(k);
    }
    return this;
  }
  setAttribute(n, v) {
    this.attrs.set(n, String(v));
  }
  getAttribute(n) {
    return this.attrs.has(n) ? this.attrs.get(n) : null;
  }
  removeAttribute(n) {
    this.attrs.delete(n);
  }
  descendants() {
    const out = [];
    for (const c of this.children) out.push(c, ...c.descendants());
    return out;
  }
  matches(sel) {
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    const m = /^\[([\w-]+)(?:=['"]([^'"]*)['"])?\]$/.exec(sel);
    if (!m) return false;
    if (!this.attrs.has(m[1])) return false;
    return m[2] === undefined || this.attrs.get(m[1]) === m[2];
  }
}

function makeDoc() {
  const left = new El('aside', 'ft-home-v2-left');
  const right = new El('aside', 'ft-home-v2-right');
  const list = new El('div', 'ft-home-v2-skeleton-right-list');
  const rows = [
    'ft-home-v2-skeleton-right-sit-yin',
    'ft-home-v2-skeleton-right-thought-drop',
    'ft-home-v2-skeleton-right-guided',
    'ft-home-v2-skeleton-right-question',
    'ft-home-v2-skeleton-right-practice-log'
  ].map((id) => new El('button', id));
  list.append(...rows);
  right.append(list);
  const ctas = new El('nav', 'ft-wide-home-ctas');
  ctas.append(new El('button', 'ft-home-begin-practice'));
  const root = new El('div', 'app').append(left, ctas, right);
  const all = () => [root, ...root.descendants()];
  return {
    root,
    right,
    list,
    getElementById: (id) => all().find((e) => e.id === id) ?? null,
    querySelector(sel) {
      return all().find((e) => e.matches(sel)) ?? null;
    },
    querySelectorAll(sel) {
      return all().filter((e) => e.matches(sel));
    }
  };
}

function storageWith(value) {
  const map = new Map();
  if (value !== undefined) map.set(COLD_START_GOAL_CHOICE_LOCAL_KEY, value);
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function highlighted(doc) {
  return doc
    .querySelectorAll(`[${HOME_ORIENTATION_HIGHLIGHT_ATTR}="true"]`)
    .map((e) => e.id);
}

function snapshot(doc) {
  return doc.root.descendants().map((e) => `${e.tagName}#${e.id}`);
}

const CASES = [
  ['study-work', 'ft-home-v2-skeleton-right-sit-yin'],
  ['breath', 'ft-home-begin-practice'],
  ['mindfulness', 'ft-home-v2-skeleton-right-guided'],
  ['confide', 'ft-home-v2-skeleton-right-thought-drop']
];

test('D1–D4 each highlight only their single matching Home entry', () => {
  for (const [orientation, id] of CASES) {
    const doc = makeDoc();
    const local = storageWith(orientation);
    const target = applyHomeOrientationHighlight(doc, { localStorage: local, sessionStorage: local });
    assert.equal(target, `#${id}`, orientation);
    assert.deepEqual(highlighted(doc), [id], orientation);
  }
});

test('mapping table covers exactly D1–D4', () => {
  assert.deepEqual(Object.keys(HOME_ORIENTATION_HIGHLIGHT_TARGETS).sort(), [
    'breath',
    'confide',
    'mindfulness',
    'study-work'
  ]);
});

test('unselected / browse / D5 / invalid orientation → zero highlighted entries', () => {
  for (const value of [undefined, '', 'browse', 'growth-journey', 'focus', 'calm', 'D1', 'nope']) {
    const doc = makeDoc();
    const local = storageWith(value);
    assert.equal(
      applyHomeOrientationHighlight(doc, { localStorage: local, sessionStorage: local }),
      null,
      String(value)
    );
    assert.deepEqual(highlighted(doc), [], String(value));
  }
  assert.equal(resolveHomeOrientationHighlightSelector(null), null);
  assert.equal(resolveHomeOrientationHighlightSelector(3), null);
});

test('switching orientation moves the single highlight and clearing removes it', () => {
  const doc = makeDoc();
  const local = storageWith('study-work');
  const opts = () => ({ localStorage: local, sessionStorage: local });
  applyHomeOrientationHighlight(doc, opts());
  assert.deepEqual(highlighted(doc), ['ft-home-v2-skeleton-right-sit-yin']);
  for (const [orientation, id] of [
    ['confide', 'ft-home-v2-skeleton-right-thought-drop'],
    ['breath', 'ft-home-begin-practice'],
    ['mindfulness', 'ft-home-v2-skeleton-right-guided'],
    ['study-work', 'ft-home-v2-skeleton-right-sit-yin']
  ]) {
    local.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, orientation);
    applyHomeOrientationHighlight(doc, opts());
    const ids = highlighted(doc);
    assert.ok(ids.length <= 1);
    assert.deepEqual(ids, [id], orientation);
  }
  local.setItem(COLD_START_GOAL_CHOICE_LOCAL_KEY, 'browse');
  applyHomeOrientationHighlight(doc, opts());
  assert.deepEqual(highlighted(doc), []);
  local.removeItem(COLD_START_GOAL_CHOICE_LOCAL_KEY);
  applyHomeOrientationHighlight(doc, opts());
  assert.deepEqual(highlighted(doc), []);
});

test('highlight never changes DOM order or node count of Home entries', () => {
  const doc = makeDoc();
  const before = snapshot(doc);
  const rightBefore = doc.list.children.map((c) => c.id);
  for (const [orientation] of CASES) {
    applyHomeOrientationHighlight(doc, { orientation });
    assert.deepEqual(snapshot(doc), before);
    assert.deepEqual(doc.list.children.map((c) => c.id), rightBefore);
  }
  applyHomeOrientationHighlight(doc, { orientation: null });
  assert.deepEqual(snapshot(doc), before);
});

test('missing target entry does not throw and leaves nothing highlighted', () => {
  const doc = makeDoc();
  const begin = doc.getElementById('ft-home-begin-practice');
  begin.parent.children = begin.parent.children.filter((c) => c !== begin);
  assert.equal(applyHomeOrientationHighlight(doc, { orientation: 'breath' }), null);
  assert.deepEqual(highlighted(doc), []);
  assert.equal(applyHomeOrientationHighlight(null), null);
});

test('CSS uses gentle warm styling, no animation, and respects prefers-reduced-motion', () => {
  const css = readFileSync(
    new URL('../styles/home-orientation-subtle-highlight.css', import.meta.url),
    'utf8'
  );
  assert.match(css, /\[data-orientation-highlight='true'\]/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation: none/);
  assert.doesNotMatch(css, /@keyframes/);
  assert.doesNotMatch(css, /#d64545|\bred\b|rgb\(2[0-5]\d,\s*[0-6]?\d,\s*[0-6]?\d\)/i);
  assert.doesNotMatch(css, /display:|order:|position:/);
});

test('bootstrap is loaded from index.html and main.js is untouched by this feature', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /homeOrientationSubtleHighlightBootstrap\.js/);
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /homeOrientationSubtleHighlight/);
});


// T27 P2-1: highlight selectors must outrank the Home v2 design-freeze skeleton.
function specificity(selector) {
  const s = selector.replace(/::[\w-]+/g, 'E');
  const ids = (s.match(/#[\w-]+/g) || []).length;
  const cls = (s.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+(\([^)]*\))?/g) || []).length;
  const els = (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+(\([^)]*\))?/g, ' ')
    .split(/[\s>+~]+/)
    .filter((t) => t && t !== '*' && t !== 'E').length) + (s.match(/E/g) || []).length;
  return [ids, cls, els];
}

function cmpSpec(a, b) {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

function rulesOf(cssText) {
  const text = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const sels = m[1].split(',').map((x) => x.trim()).filter(Boolean);
    if (sels.some((x) => x.startsWith('@'))) continue;
    out.push({ selectors: sels, body: m[2] });
  }
  return out;
}

function highlightCss() {
  return readFileSync(new URL('../styles/home-orientation-subtle-highlight.css', import.meta.url), 'utf8');
}

function skeletonCss() {
  // Resolve template interpolations so `${...}` braces do not break rule parsing.
  return readFileSync(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url), 'utf8')
    .replaceAll('${HOME_V2_SKELETON_BODY_CLASS}', 'ft-home-v2-design-freeze')
    .replaceAll('${HOME_V2_BODY_CLASS}', 'ft-home-layout-v2')
    .replace(/\$\{[^}]*\}/g, 'X');
}

function highlightSelectorsFor(target) {
  return rulesOf(highlightCss())
    .filter((r) => /box-shadow|border-color/.test(r.body))
    .flatMap((r) => r.selectors)
    .filter((s) => s.includes(target) && s.includes("[data-orientation-highlight='true']"));
}

test('specificity helper sanity', () => {
  assert.deepEqual(specificity('body.ft-home-v2-design-freeze #ft-home-begin-practice'), [1, 1, 1]);
  assert.deepEqual(specificity("#ft-home-begin-practice[data-orientation-highlight='true']"), [1, 1, 0]);
  assert.deepEqual(specificity('body.ft-home-v2-design-freeze .ft-home-v2-right-row'), [0, 2, 1]);
});

test('breath: Begin Practice highlight box-shadow outranks skeleton box-shadow', () => {
  const skel = rulesOf(skeletonCss()).filter(
    (r) => /box-shadow\s*:/.test(r.body) && r.selectors.some((s) => /#ft-home-begin-practice(?![\w-])/.test(s))
  );
  const skelSelectors = skel.flatMap((r) => r.selectors).filter((s) => /#ft-home-begin-practice(?![\w-])/.test(s) && !/:/.test(s));
  assert.ok(skelSelectors.some((s) => s.endsWith('body.ft-home-v2-design-freeze #ft-home-begin-practice')));
  const hi = highlightSelectorsFor('#ft-home-begin-practice');
  assert.ok(hi.includes("#ft-home-begin-practice[data-orientation-highlight='true']"), 'plain selector kept');
  const scoped = hi.filter((s) => s.startsWith('body.ft-home-v2-design-freeze '));
  assert.equal(scoped.length, 1, 'skeleton-scoped Begin Practice selector present');
  for (const sk of skelSelectors) {
    const skSel = sk.replace('${HOME_V2_SKELETON_BODY_CLASS}', 'ft-home-v2-design-freeze').replace('${HOME_V2_BODY_CLASS}', 'ft-home-layout-v2');
    assert.ok(cmpSpec(specificity(scoped[0]), specificity(skSel)) > 0, `${scoped[0]} must beat ${skSel}`);
  }
  for (const r of rulesOf(highlightCss()).filter((r) => /box-shadow|border-color/.test(r.body))) assert.doesNotMatch(r.body, /!important/, r.selectors.join(','));
});

test('right-rail: highlight border-color and box-shadow outrank skeleton right-row rule', () => {
  const skelSelectors = rulesOf(skeletonCss())
    .flatMap((r) => (/border|box-shadow/.test(r.body) ? r.selectors : []))
    .filter((s) => /\.ft-home-v2-right-row(?![\w-])/.test(s) && !/:|\[hidden\]/.test(s));
  assert.ok(skelSelectors.length >= 1);
  const hi = highlightSelectorsFor('.ft-home-v2-right-row');
  assert.ok(hi.includes(".ft-home-v2-right-row[data-orientation-highlight='true']"), 'plain selector kept');
  const scoped = hi.filter((s) => s.startsWith('body.ft-home-v2-design-freeze '));
  assert.equal(scoped.length, 1, 'skeleton-scoped right-row selector present');
  const rule = rulesOf(highlightCss()).find((r) => r.selectors.includes(scoped[0]));
  assert.match(rule.body, /border-color\s*:/);
  assert.match(rule.body, /box-shadow\s*:/);
  for (const sk of skelSelectors) {
    const skSel = sk.replace('${HOME_V2_SKELETON_BODY_CLASS}', 'ft-home-v2-design-freeze').replace('${HOME_V2_BODY_CLASS}', 'ft-home-layout-v2');
    assert.ok(cmpSpec(specificity(scoped[0]), specificity(skSel)) > 0, `${scoped[0]} must beat ${skSel}`);
  }
});

test('every highlight styling selector requires the highlight attribute (default look unchanged)', () => {
  const rules = rulesOf(highlightCss()).filter((r) => /box-shadow|border-color/.test(r.body));
  assert.ok(rules.length >= 2);
  for (const r of rules) {
    for (const s of r.selectors) assert.match(s, /\[data-orientation-highlight='true'\]/, s);
  }
  // The pre-existing reduced-motion block keeps its transition/animation !important;
  // the highlight paint itself (box-shadow / border-color) must not rely on !important.
  for (const r of rules) assert.doesNotMatch(r.body, /!important/, r.selectors.join(','));
});
