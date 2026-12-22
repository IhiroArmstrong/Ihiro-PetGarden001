/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 3 — homeLayoutV2JourneyStrip (minimal DOM stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import {
  COMPANION_RHYTHM_STRIP_ATTR,
  JOURNEY_EXT_HOOK_ATTR,
  homeLayoutV2JourneyReadout,
  buildCompanionRhythmStrip,
  relabelCompanionRhythmStrip,
  paintHomeLayoutV2JourneySurfaces
} from './homeLayoutV2JourneyStrip.js';
import { resetHomeLayoutV2JourneyStageTipsForTests } from './homeLayoutV2JourneyStageTips.js';
import { growthJourneyHomeLineModel } from '../core/growthJourneyHomeLine.js';
import { t, setLocale, getLocale } from '../locales/i18n.js';

class FakeNode {}
class FakeHTMLElement extends FakeNode {}
const saved = {};
beforeEach(() => {
  for (const k of ['HTMLElement', 'Node']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
  globalThis.HTMLElement = FakeHTMLElement;
  globalThis.Node = FakeNode;
  resetHomeLayoutV2JourneyStageTipsForTests();
});
afterEach(() => {
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
  setLocale('en', { persist: false });
  resetHomeLayoutV2JourneyStageTipsForTests();
});

function makeEl(tag, doc) {
  const attrs = new Map();
  const classes = new Set();
  const el = new FakeHTMLElement();
  Object.assign(el, {
    tagName: tag.toUpperCase(),
    ownerDocument: doc,
    children: [],
    dataset: {},
    style: {},
    hidden: false,
    textContent: '',
    listeners: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); }
    },
    setAttribute(n, v) { attrs.set(n, String(v)); },
    getAttribute(n) { return attrs.has(n) ? attrs.get(n) : null; },
    appendChild(c) { this.children.push(c); return c; },
    append(...cs) { this.children.push(...cs); },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 40 }),
    contains: () => false
  });
  return el;
}

function makeDoc() {
  const doc = {
    body: null,
    documentElement: { dataset: {} },
    docListeners: [],
    byId: new Map(),
    queries: {},
    createElement(tag) { return makeEl(tag, doc); },
    getElementById(id) { return doc.byId.get(id) ?? null; },
    querySelector(sel) { return doc.queries[sel] ?? null; },
    querySelectorAll(sel) { return doc.queries[sel] ?? []; },
    addEventListener(type, fn, cap) { doc.docListeners.push({ type, fn, cap }); }
  };
  doc.body = makeEl('body', doc);
  doc.body.appendChild = (c) => { doc.body.children.push(c); doc.byId.set(c.id, c); return c; };
  return doc;
}

test('exported data attribute constants are stable', () => {
  assert.equal(COMPANION_RHYTHM_STRIP_ATTR, 'companionRhythm');
  assert.equal(JOURNEY_EXT_HOOK_ATTR, 'ftHomeV2JourneyExt');
});

test('homeLayoutV2JourneyReadout delegates to growthJourneyHomeLineModel (en + ja)', () => {
  assert.deepEqual(homeLayoutV2JourneyReadout(0, null), growthJourneyHomeLineModel(0, null, t));
  const en = homeLayoutV2JourneyReadout(10_000, null);
  assert.equal(en.milestone, 'long_companion');
  assert.equal(en.text, 'Long companion');
  assert.equal(en.position, 1);
  setLocale('ja', { persist: false });
  assert.equal(getLocale(), 'ja');
  const ja = homeLayoutV2JourneyReadout(10_000, null);
  assert.equal(ja.milestone, 'long_companion');
  assert.notEqual(ja.text, 'Long companion');
  assert.ok(ja.text.length > 0);
  const custom = homeLayoutV2JourneyReadout(0, 'long_companion', (k) => 'X:' + k);
  assert.equal(custom.milestone, 'long_companion');
  assert.equal(custom.text, 'X:COMPANION_RHYTHM_LABEL_LONG_COMPANION');
});

test('buildCompanionRhythmStrip builds head/stages/track with four marks', () => {
  const doc = makeDoc();
  const host = makeEl('div', doc);
  const strip = buildCompanionRhythmStrip(host);
  assert.equal(strip.className, 'ft-home-v2-journey-strip');
  assert.equal(strip.dataset.testid, 'ft-home-v2-journey-strip');
  assert.equal(strip.dataset.companionRhythm, '1');
  assert.equal(strip.dataset.ftHomeV2JourneyExt, '1');
  const [head, track] = strip.children;
  assert.equal(head.className, 'ft-home-v2-journey-strip-head');
  const stages = head.children[0];
  assert.equal(stages.className, 'ft-home-v2-journey-stages');
  assert.deepEqual(stages.children.map((li) => li.dataset.journeyStage), [
    'first_steps', 'settling_in', 'regular_pace', 'long_companion'
  ]);
  assert.deepEqual(stages.children.map((li) => li.textContent), [
    'First steps', 'Settling in', 'Regular pace', 'Long companion'
  ]);
  assert.equal(track.className, 'ft-home-v2-journey-track');
  assert.equal(track.getAttribute('aria-hidden'), 'true');
  assert.equal(track.children[0].className, 'ft-home-v2-journey-track__fill');
});

test('buildCompanionRhythmStrip honours a custom ja translator', () => {
  const doc = makeDoc();
  const host = makeEl('div', doc);
  setLocale('ja', { persist: false });
  const strip = buildCompanionRhythmStrip(host, t);
  const labels = strip.children[0].children[0].children.map((li) => li.textContent);
  assert.deepEqual(labels, ['はじめの歩み', 'なじむ頃', 'いつもの時間', '長い歩み']);
});

test('relabelCompanionRhythmStrip ignores null / non-queryable strips', () => {
  assert.doesNotThrow(() => relabelCompanionRhythmStrip(null));
  assert.doesNotThrow(() => relabelCompanionRhythmStrip(undefined));
  assert.doesNotThrow(() => relabelCompanionRhythmStrip({}));
});

test('relabelCompanionRhythmStrip rewrites labels, hides extras, restores hidden items', () => {
  const doc = makeDoc();
  const lis = [0, 1, 2, 3, 4].map(() => makeEl('li', doc));
  lis[0].hidden = true;
  lis[3].dataset = undefined;
  const strip = { querySelectorAll: (sel) => (sel === '.ft-home-v2-journey-stages li' ? lis : []) };
  setLocale('ja', { persist: false });
  relabelCompanionRhythmStrip(strip, t);
  assert.deepEqual(lis.slice(0, 4).map((li) => li.textContent), ['はじめの歩み', 'なじむ頃', 'いつもの時間', '長い歩み']);
  assert.equal(lis[0].hidden, false);
  assert.equal(lis[3].dataset, undefined);
  assert.equal(lis[2].dataset.journeyStage, 'regular_pace');
  assert.equal(lis[4].hidden, true);
});

test('paintHomeLayoutV2JourneySurfaces returns early without model or doc', () => {
  assert.doesNotThrow(() => paintHomeLayoutV2JourneySurfaces(null, makeDoc()));
  assert.doesNotThrow(() => paintHomeLayoutV2JourneySurfaces({ milestone: null, position: 0 }, null));
  // doc = undefined falls back to the default parameter document (absent in plain node).
  assert.throws(() => paintHomeLayoutV2JourneySurfaces({ milestone: null, position: 0 }, undefined), ReferenceError);
  // doc without querySelector
  assert.doesNotThrow(() => paintHomeLayoutV2JourneySurfaces({ milestone: 'first_steps', position: 0.2 }, {}));
});

test('paint clears stale where-copy binding and paints strip + fill + tips', () => {
  const doc = makeDoc();
  const where = makeEl('div', doc);
  where.dataset.journeyBound = '1';
  where.dataset.journeyStage = 'old';
  const lis = [0, 1, 2, 3, 4].map(() => makeEl('li', doc));
  const strip = makeEl('div', doc);
  strip.dataset = undefined;
  strip.querySelectorAll = () => lis;
  const fill = makeEl('span', doc);
  doc.queries['.ft-home-v2-where-copy'] = where;
  doc.queries['.ft-home-v2-journey-strip'] = strip;
  doc.queries['.ft-home-v2-journey-stages li'] = lis;
  doc.queries['.ft-home-v2-journey-track__fill'] = fill;

  paintHomeLayoutV2JourneySurfaces({ milestone: 'settling_in', position: 0.5 }, doc, t);

  assert.equal(where.dataset.journeyBound, undefined);
  assert.equal(where.dataset.journeyStage, undefined);
  assert.equal(strip.dataset, undefined);
  assert.deepEqual(lis.slice(0, 4).map((li) => li.textContent), [
    'First steps', 'Settling in', 'Regular pace', 'Long companion'
  ]);
  assert.deepEqual(lis.map((li) => li.classList.contains('is-here')), [false, true, false, false, false]);
  assert.equal(lis[4].hidden, true);
  assert.equal(lis[1].getAttribute('tabindex'), '0');
  assert.equal(fill.style.width, '50%');
});

test('paint sets strip dataset stage and hook flags; no current mark when milestone null', () => {
  const doc = makeDoc();
  const lis = [0, 1, 2, 3].map(() => makeEl('li', doc));
  lis[2].dataset = undefined;
  const strip = makeEl('div', doc);
  strip.querySelectorAll = undefined;
  doc.queries['.ft-home-v2-journey-strip'] = strip;
  const where = makeEl('div', doc);
  where.dataset = undefined;
  doc.queries['.ft-home-v2-where-copy'] = where;
  doc.queries['.ft-home-v2-journey-stages li'] = lis;
  // doc-level query returns lis; strip has no querySelectorAll so items come from doc via ??.
  paintHomeLayoutV2JourneySurfaces({ milestone: null, position: 0 }, doc, t);
  assert.equal(strip.dataset.journeyStage, '');
  assert.equal(strip.dataset.companionRhythm, '1');
  assert.equal(strip.dataset.ftHomeV2JourneyExt, '1');
  assert.ok(lis.every((li) => !li.classList?.contains('is-here')));
});

test('paint clamps fill width to [12, 100] and treats bad positions as 0', () => {
  const cases = [
    [0, '12%'],
    [0.05, '12%'],
    [0.123, '12%'],
    [0.456, '46%'],
    [1, '100%'],
    [3, '100%'],
    [-1, '12%'],
    ['abc', '12%'],
    [NaN, '12%'],
    [undefined, '12%'],
    ['0.8', '80%']
  ];
  for (const [position, expected] of cases) {
    const doc = makeDoc();
    const fill = makeEl('span', doc);
    doc.queries['.ft-home-v2-journey-track__fill'] = fill;
    paintHomeLayoutV2JourneySurfaces({ milestone: 'first_steps', position }, doc, t);
    assert.equal(fill.style.width, expected, String(position));
  }
  const doc = makeDoc();
  doc.queries['.ft-home-v2-journey-track__fill'] = { style: undefined };
  assert.doesNotThrow(() => paintHomeLayoutV2JourneySurfaces({ milestone: null, position: 0.5 }, doc, t));
});

test('paint uses default document and translator when omitted', () => {
  const doc = makeDoc();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'document');
  globalThis.document = doc;
  try {
    const fill = makeEl('span', doc);
    doc.queries['.ft-home-v2-journey-track__fill'] = fill;
    paintHomeLayoutV2JourneySurfaces({ milestone: 'regular_pace', position: 0.7 });
    assert.equal(fill.style.width, '70%');
  } finally {
    if (prev) Object.defineProperty(globalThis, 'document', prev); else delete globalThis.document;
  }
});
