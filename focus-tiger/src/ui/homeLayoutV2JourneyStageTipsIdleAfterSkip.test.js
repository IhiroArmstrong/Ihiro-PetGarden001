/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Home v2 journey stage tips: idle first screen after cold-start Skip must not park a hover tip.
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import {
  ensureHomeLayoutV2JourneyStageTips,
  resetHomeLayoutV2JourneyStageTipsForTests
} from './homeLayoutV2JourneyStageTips.js';
import { t } from '../locales/i18n.js';

class FakeHTMLElement {}
const saved = {};
let observers = [];
beforeEach(() => {
  for (const k of ['HTMLElement', 'MutationObserver']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
  globalThis.HTMLElement = FakeHTMLElement;
  observers = [];
  globalThis.MutationObserver = class {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe(target, opts) { this.target = target; this.opts = opts; }
    disconnect() {}
  };
  resetHomeLayoutV2JourneyStageTipsForTests();
});
afterEach(() => {
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
  resetHomeLayoutV2JourneyStageTipsForTests();
});

function makeLi() {
  const attrs = new Map();
  const classes = new Set();
  const li = new FakeHTMLElement();
  Object.assign(li, {
    dataset: {},
    textContent: 'Stage',
    listeners: {},
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    setAttribute(n, v) { attrs.set(n, String(v)); },
    getAttribute(n) { return attrs.has(n) ? attrs.get(n) : null; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    fire(type) { for (const fn of this.listeners[type] || []) fn({ stopPropagation() {} }); },
    getBoundingClientRect: () => ({ left: 1200, top: 850, width: 300 }),
    contains(node) { return node === li; }
  });
  return li;
}

function makeDoc(lis, { openingActive = true } = {}) {
  const bodyClasses = new Set(openingActive ? ['ft-opening-stage-active'] : []);
  const doc = {
    listeners: [],
    documentElement: { dataset: {} },
    body: {
      classList: {
        contains: (c) => bodyClasses.has(c),
        add: (c) => bodyClasses.add(c),
        remove: (c) => bodyClasses.delete(c)
      },
      appendChild(c) { doc.byId.set(c.id, c); }
    },
    byId: new Map(),
    querySelector() { return null; },
    querySelectorAll(sel) { return sel === '.ft-home-v2-journey-stages li' ? lis : []; },
    getElementById(id) { return doc.byId.get(id) ?? null; },
    createElement() {
      return Object.assign(new FakeHTMLElement(), {
        id: '', className: '', textContent: '', hidden: false, style: {}, isConnected: true,
        setAttribute() {}, getBoundingClientRect: () => ({ width: 200 }), contains() { return false; }
      });
    },
    addEventListener(type, fn) { doc.listeners.push({ type, fn }); },
    fireDoc(type) { for (const l of doc.listeners) if (l.type === type) l.fn({}); }
  };
  lis.forEach((li) => { li.ownerDocument = doc; });
  return doc;
}

function closeOpening(doc) {
  doc.body.classList.remove('ft-opening-stage-active');
  for (const o of observers) o.cb([]);
}

const tipOf = (doc) => doc.byId.get('ft-home-v2-journey-stage-tip');

test('synthetic hover right after the cold-start opening closes does not show a stage tip', () => {
  const lis = [0, 1, 2, 3].map(() => makeLi());
  const doc = makeDoc(lis);
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  assert.equal(observers.length, 1);
  assert.deepEqual(observers[0].opts.attributeFilter, ['class']);
  closeOpening(doc);
  lis[3].fire('mouseenter');
  const tip = tipOf(doc);
  assert.ok(!tip || tip.hidden === true, 'tip stays hidden on idle first screen');
});

test('a tip already open when the opening closes is hidden', () => {
  const lis = [0, 1, 2, 3].map(() => makeLi());
  const doc = makeDoc(lis);
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  lis[3].fire('mouseenter');
  assert.equal(tipOf(doc).hidden, false);
  closeOpening(doc);
  assert.equal(tipOf(doc).hidden, true);
});

test('after the pointer moves, hover opens the tip again; focus still opens it while suppressed', () => {
  const lis = [0, 1, 2, 3].map(() => makeLi());
  const doc = makeDoc(lis);
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  closeOpening(doc);
  lis[2].fire('focus');
  assert.equal(tipOf(doc).hidden, false);
  lis[2].fire('blur');
  assert.equal(tipOf(doc).hidden, true);
  lis[3].fire('mouseenter');
  assert.equal(tipOf(doc).hidden, true);
  doc.fireDoc('pointermove');
  lis[3].fire('mouseenter');
  assert.equal(tipOf(doc).hidden, false);
  assert.equal(tipOf(doc).textContent, 'A long companionship of sitting together.');
});

test('without an opening stage, hover tips behave as before', () => {
  const lis = [0, 1, 2, 3].map(() => makeLi());
  const doc = makeDoc(lis, { openingActive: false });
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  lis[0].fire('mouseenter');
  assert.equal(tipOf(doc).hidden, false);
});
