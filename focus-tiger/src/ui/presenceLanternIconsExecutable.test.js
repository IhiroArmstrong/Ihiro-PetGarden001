/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 4 — presenceLanternIcons (executable; minimal SVG DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createGlobalLanternIcon,
  createCircleLanternIcon,
  createPresenceLanternShell
} from './presenceLanternIcons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function makeNode(tag, ns) {
  const node = {
    tagName: tag,
    namespaceURI: ns,
    attrs: new Map(),
    children: [],
    className: '',
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
    appendChild(c) { this.children.push(c); c.parent = this; return c; },
    append(...cs) { for (const c of cs) this.appendChild(c); }
  };
  return node;
}

function makeDoc() {
  const calls = [];
  return {
    calls,
    createElementNS(ns, tag) { calls.push(['ns', ns, tag]); return makeNode(tag, ns); },
    createElement(tag) { calls.push(['html', tag]); return makeNode(tag, null); }
  };
}

const kids = (n, tag) => n.children.filter((c) => c.tagName === tag);
const gradientOf = (svg) => kids(svg, 'defs')[0].children[0];
const stopColors = (svg) => gradientOf(svg).children.map((s) => s.getAttribute('stop-color'));
const walk = (n, out = []) => { out.push(n); for (const c of n.children) walk(c, out); return out; };

test('createGlobalLanternIcon builds a warm gold paper lantern in the SVG namespace', () => {
  const doc = makeDoc();
  const svg = createGlobalLanternIcon(doc, 'g-1');
  assert.equal(svg.tagName, 'svg');
  assert.equal(svg.namespaceURI, SVG_NS);
  assert.ok(doc.calls.every(([kind, ns]) => kind === 'ns' && ns === SVG_NS));
  assert.equal(svg.getAttribute('width'), '28');
  assert.equal(svg.getAttribute('height'), '32');
  assert.equal(svg.getAttribute('viewBox'), '0 0 14 16');
  assert.equal(svg.getAttribute('aria-hidden'), 'true');
  assert.equal(svg.getAttribute('focusable'), 'false');
  const grad = gradientOf(svg);
  assert.equal(grad.tagName, 'radialGradient');
  assert.equal(grad.getAttribute('id'), 'g-1');
  assert.deepEqual(stopColors(svg), ['#FFE9B8', '#D4A24A']);
  assert.equal(kids(svg, 'rect')[0].getAttribute('fill'), 'url(#g-1)');
  assert.equal(kids(svg, 'line').length, 2);
  assert.equal(kids(svg, 'circle').length, 1);
});

test('createCircleLanternIcon default variant uses the blue palette', () => {
  const svg = createCircleLanternIcon(makeDoc(), 'c-0');
  assert.equal(svg.getAttribute('width'), '24');
  assert.equal(svg.getAttribute('height'), '28');
  assert.equal(svg.getAttribute('viewBox'), '0 0 12 14');
  assert.equal(gradientOf(svg).getAttribute('id'), 'c-0');
  assert.deepEqual(stopColors(svg), ['#E8F0FF', '#8AA4C8']);
  assert.equal(kids(svg, 'rect')[0].getAttribute('stroke'), '#8AA4C8');
  assert.equal(kids(svg, 'circle')[0].getAttribute('opacity'), '0.85');
});

test('createCircleLanternIcon was-here variant is muted', () => {
  const svg = createCircleLanternIcon(makeDoc(), 'c-1', 'was-here');
  assert.deepEqual(stopColors(svg), ['#DCE4EE', '#9AA8B8']);
  assert.equal(kids(svg, 'rect')[0].getAttribute('fill'), 'url(#c-1)');
  assert.equal(kids(svg, 'rect')[0].getAttribute('stroke'), '#9AA8B8');
  assert.equal(kids(svg, 'circle')[0].getAttribute('opacity'), '0.55');
});

test('createCircleLanternIcon unknown variant falls back to default palette', () => {
  const svg = createCircleLanternIcon(makeDoc(), 'c-2', 'something-else');
  assert.deepEqual(stopColors(svg), ['#E8F0FF', '#8AA4C8']);
});

test('every lantern instance keeps its own gradient id (no cross-instance url refs)', () => {
  const doc = makeDoc();
  const a = createPresenceLanternShell(doc, 'circle', 0);
  const b = createPresenceLanternShell(doc, 'circle', 1);
  const ids = [a, b].map((s) => gradientOf(s.children[0]).getAttribute('id'));
  assert.deepEqual(ids, ['circle-presence-lantern-grad-0', 'circle-presence-lantern-grad-1']);
  for (const [shell, id] of [[a, ids[0]], [b, ids[1]]]) {
    for (const n of walk(shell)) {
      const fill = n.getAttribute('fill');
      if (fill && fill.startsWith('url(')) assert.equal(fill, 'url(#' + id + ')');
    }
  }
});

test('createPresenceLanternShell global wraps the gold global lantern', () => {
  const doc = makeDoc();
  const shell = createPresenceLanternShell(doc, 'global', 3, 'was-here');
  assert.equal(shell.tagName, 'span');
  assert.equal(shell.namespaceURI, null);
  assert.equal(shell.className, 'quiet-together-lanterns__lantern');
  assert.equal(shell.children.length, 1);
  const svg = shell.children[0];
  assert.equal(svg.getAttribute('width'), '28');
  assert.equal(gradientOf(svg).getAttribute('id'), 'global-presence-lantern-grad-3');
  assert.deepEqual(stopColors(svg), ['#FFE9B8', '#D4A24A']);
});

test('createPresenceLanternShell circle default and was-here classes', () => {
  const doc = makeDoc();
  const def = createPresenceLanternShell(doc, 'circle', 2);
  assert.equal(def.className, 'focus-circle-presence__lantern');
  assert.deepEqual(stopColors(def.children[0]), ['#E8F0FF', '#8AA4C8']);
  const was = createPresenceLanternShell(doc, 'circle', 2, 'was-here');
  assert.equal(was.className, 'focus-circle-presence__lantern focus-circle-presence__lantern--was-here');
  assert.deepEqual(stopColors(was.children[0]), ['#DCE4EE', '#9AA8B8']);
  assert.equal(gradientOf(was.children[0]).getAttribute('id'), 'circle-presence-lantern-grad-2');
});
