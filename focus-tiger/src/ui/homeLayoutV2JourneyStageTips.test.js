/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 3 — homeLayoutV2JourneyStageTips (minimal DOM stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import {
  ensureHomeLayoutV2JourneyStageTips,
  homeLayoutV2JourneyStageTipStyles,
  resetHomeLayoutV2JourneyStageTipsForTests
} from './homeLayoutV2JourneyStageTips.js';
import { t, setLocale } from '../locales/i18n.js';

class FakeNode {}
class FakeHTMLElement extends FakeNode {}
const saved = {};
beforeEach(() => {
  for (const k of ['HTMLElement', 'Node', 'window', 'document']) saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
  globalThis.HTMLElement = FakeHTMLElement;
  globalThis.Node = FakeNode;
  globalThis.window = { innerWidth: 1440 };
  resetHomeLayoutV2JourneyStageTipsForTests();
});
afterEach(() => {
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
  setLocale('en', { persist: false });
  resetHomeLayoutV2JourneyStageTipsForTests();
});

function makeLi(doc, text = 'Stage', { rect } = {}) {
  const attrs = new Map();
  const classes = new Set();
  const li = new FakeHTMLElement();
  Object.assign(li, {
    ownerDocument: doc,
    dataset: {},
    textContent: text,
    listeners: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    setAttribute(n, v) { attrs.set(n, String(v)); },
    getAttribute(n) { return attrs.has(n) ? attrs.get(n) : null; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    fire(type, ev = {}) {
      const e = { stopPropagation() { e.stopped = true; }, ...ev };
      for (const fn of this.listeners[type] || []) fn(e);
      return e;
    },
    getBoundingClientRect: () => rect || { left: 600, top: 800, width: 60 },
    contains(node) { return node === li || (node && node.parentLi === li); }
  });
  return li;
}

function makeTip(doc, width = 200) {
  const tip = new FakeHTMLElement();
  Object.assign(tip, {
    id: '',
    className: '',
    textContent: '',
    hidden: false,
    style: {},
    isConnected: true,
    attrs: {},
    setAttribute(n, v) { this.attrs[n] = v; },
    getBoundingClientRect: () => ({ width }),
    contains(node) { return node === tip; }
  });
  tip.doc = doc;
  return tip;
}

function makeDoc(lis, { tipWidth = 200, presetTip = null, noBody = false, noDocEl = false } = {}) {
  const doc = {
    lis,
    created: [],
    byId: new Map(),
    listeners: [],
    documentElement: noDocEl ? undefined : { dataset: {} },
    body: null,
    querySelector() { return null; },
    querySelectorAll(sel) { return sel === '.ft-home-v2-journey-stages li' ? doc.lis : []; },
    getElementById(id) { return doc.byId.get(id) ?? null; },
    createElement() { const tip = makeTip(doc, tipWidth); doc.created.push(tip); return tip; },
    addEventListener(type, fn, cap) { doc.listeners.push({ type, fn, cap }); },
    click(target) {
      for (const l of doc.listeners) if (l.type === 'click') l.fn({ target });
    }
  };
  if (!noBody) {
    doc.body = { appendChild(c) { doc.byId.set(c.id, c); } };
  }
  if (presetTip) doc.byId.set('ft-home-v2-journey-stage-tip', presetTip);
  return doc;
}

function tipOf(doc) { return doc.byId.get('ft-home-v2-journey-stage-tip'); }

test('ensure ignores missing doc, doc without querySelector, and empty stage lists', () => {
  assert.doesNotThrow(() => ensureHomeLayoutV2JourneyStageTips(null));
  // undefined falls back to default parameter document (absent in plain node).
  assert.throws(() => ensureHomeLayoutV2JourneyStageTips(undefined), ReferenceError);
  assert.doesNotThrow(() => ensureHomeLayoutV2JourneyStageTips({}));
  const doc = makeDoc([]);
  doc.querySelectorAll = undefined;
  assert.doesNotThrow(() => ensureHomeLayoutV2JourneyStageTips(doc));
  assert.equal(doc.listeners.length, 0);
  const doc2 = makeDoc([]);
  ensureHomeLayoutV2JourneyStageTips(doc2);
  assert.equal(doc2.listeners.length, 0);
});

test('ensure wires four stage items once: class, stage dataset, tabindex, aria-label', () => {
  const doc = makeDoc([]);
  doc.lis = [' First ', 'Second', '', 'Fourth', 'Fifth'].map((s) => makeLi(doc, s));
  const plain = { notHtml: true };
  doc.lis.push(plain);
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  const stages = ['first_steps', 'settling_in', 'regular_pace', 'long_companion'];
  doc.lis.slice(0, 4).forEach((li, i) => {
    assert.equal(li.dataset.journeyStage, stages[i]);
    assert.equal(li.classList.contains('ft-home-v2-journey-stage--interactive'), true);
    assert.equal(li.getAttribute('tabindex'), '0');
    assert.equal(li.getAttribute('data-journey-stage-tip-wired'), '1');
    for (const type of ['mouseenter', 'mouseleave', 'focus', 'blur', 'click']) {
      assert.equal(li.listeners[type].length, 1, type);
    }
  });
  assert.equal(doc.lis[0].getAttribute('aria-label'), 'First');
  assert.equal(doc.lis[2].getAttribute('aria-label'), '');
  // 5th li has no milestone -> untouched
  assert.equal(doc.lis[4].getAttribute('tabindex'), null);
  assert.equal(doc.lis[5].getAttribute, undefined);
  // no textContent at all -> aria-label falls back to the stage id
  const noText = makeLi(doc);
  noText.textContent = undefined;
  const doc3 = makeDoc([noText]);
  ensureHomeLayoutV2JourneyStageTips(doc3, t);
  assert.equal(noText.getAttribute('aria-label'), 'first_steps');
  assert.equal(doc.documentElement.dataset.journeyStageTipDocWired, '1');
  assert.equal(doc.listeners.length, 1);
  assert.equal(doc.listeners[0].cap, true);

  // re-run: no duplicate listeners, doc listener still single
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  assert.equal(doc.lis[0].listeners.click.length, 1);
  assert.equal(doc.listeners.length, 1);
});

test('hover and focus open the tip with en / ja explanation; leave / blur hide it', () => {
  const doc = makeDoc([]);
  doc.lis = [0, 1, 2, 3].map(() => makeLi(doc));
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  const [li0, li1] = doc.lis;
  li0.fire('mouseenter');
  const tip = tipOf(doc);
  assert.equal(tip.hidden, false);
  assert.equal(tip.textContent, 'A first stretch of sitting together.');
  assert.equal(tip.getAttribute ? undefined : tip.attrs.role, 'tooltip');
  assert.equal(tip.className, 'ft-home-v2-journey-stage-tip');
  assert.equal(tip.style.transform, 'translate(-50%, -100%)');
  assert.equal(tip.style.top, '792px');
  assert.equal(tip.style.left, '630px');
  li0.fire('mouseleave');
  assert.equal(tip.hidden, true);
  assert.equal(tip.textContent, '');

  setLocale('ja', { persist: false });
  li1.fire('focus');
  assert.equal(tip.hidden, false);
  assert.equal(tip.textContent, '一緒の坐りが、なじんできた頃。');
  li1.fire('blur');
  assert.equal(tip.hidden, true);
});

test('missing stage, unknown key echo, and empty translation do not open a tip', () => {
  const doc = makeDoc([]);
  doc.lis = [0, 1, 2, 3].map(() => makeLi(doc));
  ensureHomeLayoutV2JourneyStageTips(doc, (k) => k);
  doc.lis[0].fire('mouseenter');
  assert.equal(tipOf(doc), undefined);
  ensureNoTipEcho(doc);
});

function ensureNoTipEcho(doc) {
  const li = doc.lis[1];
  delete li.dataset.journeyStage;
  li.fire('mouseenter');
  assert.equal(tipOf(doc), undefined);
  li.dataset.journeyStage = 'settling_in';
  // translate returning '' -> showTipForLi not called with text
  const doc2 = makeDoc([]);
  doc2.lis = [0, 1].map(() => makeLi(doc2));
  ensureHomeLayoutV2JourneyStageTips(doc2, () => '');
  doc2.lis[0].fire('mouseenter');
  assert.equal(tipOf(doc2), undefined);
}

test('click pins the tip, second click unpins, clicking another stage moves the pin', () => {
  const doc = makeDoc([]);
  doc.lis = [0, 1, 2, 3].map(() => makeLi(doc));
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  const [a, b] = doc.lis;
  const ev = a.fire('click');
  assert.equal(ev.stopped, true);
  const tip = tipOf(doc);
  assert.equal(tip.hidden, false);
  assert.equal(a.classList.contains('is-tip-pinned'), true);

  // pinned: leaving / blurring the pinned item keeps the tip
  a.fire('mouseleave');
  a.fire('blur');
  assert.equal(tip.hidden, false);
  // hovering another item while pinned elsewhere is ignored
  b.fire('mouseenter');
  b.fire('focus');
  assert.equal(tip.textContent, 'A first stretch of sitting together.');
  // leaving another item while a pin exists hides? hideTip sees pinnedLi -> returns
  b.fire('mouseleave');
  assert.equal(tip.hidden, false);

  // pin moves to b
  b.fire('click');
  assert.equal(a.classList.contains('is-tip-pinned'), false);
  assert.equal(b.classList.contains('is-tip-pinned'), true);
  assert.equal(tip.textContent, 'The sit is starting to feel familiar.');
  // hovering the pinned item itself is allowed
  b.fire('mouseenter');
  assert.equal(tip.hidden, false);

  // second click on pinned item unpins
  b.fire('click');
  assert.equal(b.classList.contains('is-tip-pinned'), false);
  assert.equal(tip.hidden, true);
});

test('outside document click unpins; clicks inside pinned item or tip keep it', () => {
  const doc = makeDoc([]);
  doc.lis = [0, 1, 2, 3].map(() => makeLi(doc));
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  const a = doc.lis[0];
  // outside click with nothing pinned is harmless
  doc.click(new FakeNode());
  a.fire('click');
  const tip = tipOf(doc);
  doc.click('not-a-node');
  assert.equal(tip.hidden, false);
  const child = new FakeNode();
  child.parentLi = a;
  doc.click(child);
  assert.equal(tip.hidden, false);
  assert.equal(a.classList.contains('is-tip-pinned'), true);
  doc.click(tip);
  assert.equal(tip.hidden, false);
  doc.click(new FakeNode());
  assert.equal(tip.hidden, true);
  assert.equal(a.classList.contains('is-tip-pinned'), false);
});

test('tip position is clamped to the viewport and falls back to offsetWidth / 375', () => {
  // left edge: center would be 20, half tip 150 -> clamp to 158
  const doc = makeDoc([], { tipWidth: 300 });
  doc.lis = [makeLi(doc, 'S', { rect: { left: 0, top: 2, width: 40 } })];
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  doc.lis[0].fire('mouseenter');
  const tip = tipOf(doc);
  assert.equal(tip.style.left, '158px');
  assert.equal(tip.style.top, '8px');

  // right edge at 1440: center 1430 -> clamp to 1440 - 8 - 150 = 1282
  resetHomeLayoutV2JourneyStageTipsForTests();
  const doc2 = makeDoc([], { tipWidth: 300 });
  doc2.lis = [makeLi(doc2, 'S', { rect: { left: 1410, top: 500, width: 40 } })];
  ensureHomeLayoutV2JourneyStageTips(doc2, t);
  doc2.lis[0].fire('mouseenter');
  assert.equal(tipOf(doc2).style.left, '1282px');

  // no getBoundingClientRect on tip -> offsetWidth; no window -> 375 fallback
  resetHomeLayoutV2JourneyStageTipsForTests();
  delete globalThis.window;
  const doc3 = makeDoc([]);
  doc3.lis = [makeLi(doc3, 'S', { rect: { left: 350, top: 500, width: 40 } })];
  doc3.createElement = () => {
    const tip3 = makeTip(doc3);
    tip3.getBoundingClientRect = undefined;
    tip3.offsetWidth = 100;
    doc3.created.push(tip3);
    return tip3;
  };
  ensureHomeLayoutV2JourneyStageTips(doc3, t);
  doc3.lis[0].fire('mouseenter');
  // maxCenter = 375 - 8 - 50 = 317
  assert.equal(tipOf(doc3).style.left, '317px');

  // no width info at all -> 0
  resetHomeLayoutV2JourneyStageTipsForTests();
  const doc4 = makeDoc([]);
  doc4.lis = [makeLi(doc4, 'S', { rect: { left: 100, top: 500, width: 40 } })];
  doc4.createElement = () => {
    const tip4 = makeTip(doc4);
    tip4.getBoundingClientRect = undefined;
    return tip4;
  };
  ensureHomeLayoutV2JourneyStageTips(doc4, t);
  doc4.lis[0].fire('mouseenter');
  assert.equal(tipOf(doc4).style.left, '120px');
});

test('reuses an existing tip element by id and recreates a disconnected cached tip', () => {
  const preset = makeTip(null);
  preset.id = 'ft-home-v2-journey-stage-tip';
  const doc = makeDoc([], { presetTip: preset });
  doc.lis = [0, 1].map(() => makeLi(doc));
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  doc.lis[0].fire('mouseenter');
  assert.equal(doc.created.length, 0);
  assert.equal(preset.hidden, false);

  // cached tip disconnected and no longer in doc -> new tip created
  resetHomeLayoutV2JourneyStageTipsForTests();
  preset.isConnected = false;
  doc.byId.delete('ft-home-v2-journey-stage-tip');
  // cached reference is cleared by reset; simulate cache by opening then disconnecting
  doc.lis[0].fire('mouseenter');
  const created = tipOf(doc);
  assert.equal(doc.created.length, 1);
  created.isConnected = false;
  doc.byId.delete('ft-home-v2-journey-stage-tip');
  doc.lis[1].fire('mouseenter');
  assert.equal(doc.created.length, 2);
});

test('doc without body still gets a tip object; doc without documentElement still wires outside click', () => {
  const doc = makeDoc([], { noBody: true, noDocEl: true });
  doc.lis = [makeLi(doc)];
  ensureHomeLayoutV2JourneyStageTips(doc, t);
  doc.lis[0].fire('mouseenter');
  assert.equal(doc.created.length, 1);
  assert.equal(doc.listeners.length, 1);
  // hide with no tip in doc is a no-op
  doc.lis[0].fire('mouseleave');
});

test('default doc parameter uses global document', () => {
  const doc = makeDoc([]);
  doc.lis = [makeLi(doc)];
  globalThis.document = doc;
  ensureHomeLayoutV2JourneyStageTips();
  assert.equal(doc.lis[0].dataset.journeyStage, 'first_steps');
});

test('styles include interactive, tip and pinned rules with a z-index above cluster', () => {
  const css = homeLayoutV2JourneyStageTipStyles();
  assert.match(css, /li\.ft-home-v2-journey-stage--interactive/);
  assert.match(css, /\.ft-home-v2-journey-stage-tip/);
  assert.match(css, /li\.is-tip-pinned/);
  assert.match(css, /z-index: 14;/);
  assert.match(css, /cursor: help;/);
});
